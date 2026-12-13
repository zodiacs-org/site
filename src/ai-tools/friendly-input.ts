/**
 * Friendly input (ZOD-441): what a person or an assistant writes is put in the form a tool's input schema takes,
 * before the schema is checked, whenever there is exactly one way to read it. The published input schemas are
 * unchanged; only more of what people write now reaches them.
 *
 * - A date with the month's name ("June 15, 1990", "15 June 1990", "Jun 15 1990", "15th of June, 1990") or with the
 *   year first ("1990/06/15", "1990.6.15") becomes 1990-06-15, read as ./birth-date-age-gate.ts reads such a date (a
 *   weekday or a two-digit year is not read here, as the gate does not settle it either). A date written in numbers with the year last
 *   ("03/04/1990") can be read day first or month first, so it is refused with a sentence asking for YYYY-MM-DD or
 *   the month's name. A day the calendar does not have (2026-02-30) is still refused by the tool itself.
 * - A month and day for a birthday without a year ("June 15", "15 June") becomes 06-15.
 * - A 12-hour time ("2:30 PM", "9:05 am", "12:00 AM", "12:30pm") becomes 14:30, 09:05, 00:00 and 12:30, and a 24-hour
 *   time with one hour digit or with :00 seconds ("9:05", "14:30:00") becomes 09:05 and 14:30.
 * - A value from a fixed list is matched without regard to case or surrounding spaces ("  SCORPIO  " is scorpio,
 *   "mercury" is Mercury).
 * - A time zone abbreviation or a fixed offset (EST, PDT, IST, CET, BST, GMT+2) is refused in plain words: it does not
 *   say which place's clock it is or how that clock changed, so a region zone (America/New_York) or the birth city and
 *   country is asked for. UTC and GMT on their own, and every tzdb name, are taken as they are.
 *
 * Which rule applies to a field is read from the tool's own JSON Schema: a date, month-day, clock or zone field by its
 * pattern, a list by its enum. Refusals name the field and never repeat what was sent. Pure: nothing is stored or
 * logged.
 */
import { z } from 'zod';
import { ZONE_PATTERN } from './contracts';

type JsonSchema = {
  type?: string | string[];
  pattern?: string;
  enum?: unknown[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
};

/** What a field's schema says it holds, for the rules above. */
type FieldKind = { kind: 'date' } | { kind: 'month-day' } | { kind: 'clock' } | { kind: 'zone' } | { kind: 'enum'; values: string[] };

const CLOCK_PATTERN = '^(?:[01]\\d|2[0-3]):[0-5]\\d$';
const MONTH_DAY_PATTERN = '^\\d{2}-\\d{2}$';
/** The calendar date patterns the tools use: ^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$ and narrower ranges of the same form. */
const DATE_PATTERN = /^\^\(\?:\d{2}(?:\|\d{2})*\)\\d\{2\}-\\d\{2\}-\\d\{2\}\$$/u;

/** English month names, their three-letter abbreviations and Sept, as month numbers. */
const MONTHS: ReadonlyMap<string, number> = new Map(
  ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
    .flatMap((name, index) => [[name, index + 1], [name.slice(0, 3), index + 1], ...(name === 'september' ? [['sept', index + 1]] : [])] as [string, number][]),
);

/**
 * Abbreviations people write for a clock, which name no place: each stands for several places, or for a clock that
 * changes with daylight saving while the abbreviation does not. tzdb itself keeps a few (EST, MST, HST, CET, EET, WET,
 * MET) as fixed offsets, so a sign-up form's "EST" in July would be read an hour off.
 */
const ZONE_ABBREVIATIONS: ReadonlySet<string> = new Set([
  'EST', 'EDT', 'CST', 'CDT', 'MST', 'MDT', 'PST', 'PDT', 'AKST', 'AKDT', 'HST', 'HDT', 'AST', 'ADT', 'NST', 'NDT',
  'BST', 'IST', 'WET', 'WEST', 'CET', 'CEST', 'MET', 'MEST', 'EET', 'EEST', 'MSK', 'IDT', 'SAST', 'WAT', 'CAT', 'EAT',
  'PKT', 'NPT', 'ICT', 'WIB', 'WITA', 'WIT', 'SGT', 'MYT', 'PHT', 'HKT', 'JST', 'KST', 'AWST', 'ACST', 'ACDT', 'AEST',
  'AEDT', 'NZST', 'NZDT', 'BRT', 'ART', 'CLT', 'COT', 'PET', 'VET',
]);
/** GMT or UTC with an offset (GMT+2, UTC-05:00, UTC +5:30): a fixed clock with no daylight saving and no place. */
const FIXED_OFFSET = /^(?:GMT|UTC|UT)\s*[+-]\s*(\d{1,2})(?::?(\d{2}))?$/iu;

const ZONE_REFUSAL = (field: string) => `${field} needs a time zone with a place in its name, such as America/New_York or Europe/London. An abbreviation or a fixed offset does not say which place's clock it is, or when that clock moved for daylight saving. Give the city and country instead, and Zodiacs finds the zone.`;
const DATE_ORDER_REFUSAL = (field: string) => `${field} is written in numbers that can be read day first or month first. Give it as YYYY-MM-DD, such as 1994-05-14, or with the month's name, such as 14 May 1994.`;

const SCHEMAS = new WeakMap<object, JsonSchema>();

/** The tool's input schema as JSON Schema, worked out once per schema. */
function jsonSchemaOf(schema: z.ZodType): JsonSchema {
  let json = SCHEMAS.get(schema);
  if (!json) {
    try { json = z.toJSONSchema(schema, { unrepresentable: 'any', io: 'input' }) as JsonSchema; } catch { json = {}; }
    SCHEMAS.set(schema, json);
  }
  return json;
}

function kindOf(schema: JsonSchema | undefined): FieldKind | null {
  if (!schema) return null;
  if (Array.isArray(schema.enum) && schema.enum.length > 0 && schema.enum.every((value) => typeof value === 'string')) return { kind: 'enum', values: schema.enum as string[] };
  if (typeof schema.pattern !== 'string') return null;
  if (DATE_PATTERN.test(schema.pattern)) return { kind: 'date' };
  if (schema.pattern === MONTH_DAY_PATTERN) return { kind: 'month-day' };
  if (schema.pattern === CLOCK_PATTERN) return { kind: 'clock' };
  if (schema.pattern === ZONE_PATTERN.source) return { kind: 'zone' };
  return null;
}

/** Every schema a property can take, across anyOf, oneOf and allOf branches. */
function propertySchemas(schema: JsonSchema | undefined, name: string, into: JsonSchema[] = []): JsonSchema[] {
  if (!schema) return into;
  if (schema.properties && Object.hasOwn(schema.properties, name)) into.push(schema.properties[name]);
  for (const branch of [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.allOf ?? [])]) propertySchemas(branch, name, into);
  return into;
}

/** The schemas an array's items can take, across branches. */
function itemSchemas(schema: JsonSchema | undefined, into: JsonSchema[] = []): JsonSchema[] {
  if (!schema) return into;
  if (schema.items) into.push(schema.items);
  for (const branch of [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.allOf ?? [])]) itemSchemas(branch, into);
  return into;
}

const pad = (value: number) => String(value).padStart(2, '0');
const isoDate = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;
const monthOf = (word: string) => MONTHS.get(word.toLowerCase().replace(/\.$/u, '')) ?? null;
const dayOf = (word: string) => { const match = /^(\d{1,2})(?:st|nd|rd|th)?$/iu.exec(word); return match ? Number(match[1]) : null; };
const fourDigitYear = (word: string) => (/^\d{4}$/u.test(word) ? Number(word) : null);

export type DateReading = { value: string } | { ambiguous: true } | null;

/**
 * A full date in one reading, as YYYY-MM-DD (not yet checked against the calendar beyond month 1 to 12 and day 1 to
 * 31); { ambiguous: true } for numbers with the year last; null when there is no single reading.
 */
export function readFullDate(text: string): DateReading {
  const value = text.trim().replace(/\s+/gu, ' ');
  // Year first in numbers: 1990/06/15, 1990.6.15, 1990-6-15, 1990 6 15.
  const yearFirst = /^(\d{4})\s*(?:[-/.]|\s)\s*(\d{1,2})\s*(?:[-/.]|\s)\s*(\d{1,2})$/u.exec(value);
  if (yearFirst) return checked(Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3]));
  // The year last in numbers: 03/04/1990, 3-4-1990, 03.04.90, 03 04 1990. Day first or month first, so it is asked for
  // again whenever either order is a day on the calendar; with neither (32/13/2020) there is no date to ask about.
  const yearLast = /^(\d{1,2})\s*(?:[-/.]|\s)\s*(\d{1,2})\s*(?:[-/.]|\s)\s*(\d{2}|\d{4})$/u.exec(value);
  if (yearLast) {
    const [first, second] = [Number(yearLast[1]), Number(yearLast[2])];
    const years = yearLast[3].length === 4 ? [Number(yearLast[3])] : [1900 + Number(yearLast[3]), 2000 + Number(yearLast[3])];
    const real = (month: number, day: number) => years.some((year) => month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month));
    return real(second, first) || real(first, second) ? { ambiguous: true } : null;
  }
  // With the month's name, in any of its three places, the year in four digits.
  const words = value.toLowerCase().replace(/,/gu, ' ').split(/[\s/-]+/u).filter((word) => word && word !== 'of' && word !== 'the');
  if (words.length !== 3) return null;
  const monthAt = words.findIndex((word) => monthOf(word) !== null);
  if (monthAt < 0) return null;
  // The other two words are the year, in four digits, and the day, in one or two with an ordinal ending allowed:
  // "June 15 1990", "15 June 1990", "1990 June 15". A day never has four digits, so only one reading is possible.
  const others = words.filter((_, index) => index !== monthAt);
  const yearAt = others.findIndex((word) => fourDigitYear(word) !== null);
  if (yearAt < 0) return null;
  const day = dayOf(others[1 - yearAt]);
  return day === null ? null : checked(fourDigitYear(others[yearAt])!, monthOf(words[monthAt])!, day);
}

function daysIn(year: number, month: number): number {
  return month === 2 ? (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function checked(year: number, month: number, day: number): DateReading {
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { value: isoDate(year, month, day) } : null;
}

/** A month and day with the month's name and no year ("June 15", "15th of June"), as MM-DD; null otherwise. */
export function readMonthDay(text: string): string | null {
  const words = text.trim().toLowerCase().replace(/,/gu, ' ').split(/[\s/-]+/u).filter((word) => word && word !== 'of' && word !== 'the');
  if (words.length !== 2) return null;
  const monthAt = words.findIndex((word) => monthOf(word) !== null);
  if (monthAt < 0) return null;
  const day = dayOf(words[1 - monthAt]);
  return day !== null && day >= 1 && day <= 31 ? `${pad(monthOf(words[monthAt])!)}-${pad(day)}` : null;
}

/** A clock time as HH:MM, from 12-hour or loosely written 24-hour forms; null when there is no single reading. */
export function readClock(text: string): string | null {
  const value = text.trim().toLowerCase().replace(/\s+/gu, ' ');
  const twelve = /^(\d{1,2})(?:[:.](\d{2}))?\s*(a|p)\.?\s*m\.?$/u.exec(value);
  if (twelve) {
    const hour = Number(twelve[1]);
    const minute = twelve[2] === undefined ? 0 : Number(twelve[2]);
    if (hour < 1 || hour > 12 || minute > 59) return null;
    return `${pad((hour % 12) + (twelve[3] === 'p' ? 12 : 0))}:${pad(minute)}`;
  }
  const twentyFour = /^(\d{1,2}):(\d{2})(?::00)?$/u.exec(value);
  if (twentyFour) {
    const hour = Number(twentyFour[1]);
    const minute = Number(twentyFour[2]);
    return hour <= 23 && minute <= 59 ? `${pad(hour)}:${pad(minute)}` : null;
  }
  return null;
}

/** True for a zone abbreviation or a GMT or UTC offset other than zero, which Zodiacs asks to be named by place. */
export function isZoneAbbreviation(text: string): boolean {
  const value = text.trim();
  if (ZONE_ABBREVIATIONS.has(value.toUpperCase())) return true;
  const offset = FIXED_OFFSET.exec(value);
  return !!offset && (Number(offset[1]) !== 0 || Number(offset[2] ?? 0) !== 0);
}

export interface FriendlyArguments {
  /** The arguments with every value put in the form its schema takes, or the very same object when nothing changed. */
  args: unknown;
  /** A refusal naming the field, for a value that has no single reading; null otherwise. */
  refusal: string | null;
}

/**
 * The arguments with each value read as its field's schema takes it (see the rules above). Only string values change;
 * anything else, and every field the rules do not cover, is left as it was. The input object itself is never changed.
 */
export function friendlyArguments(args: unknown, schema: z.ZodType): FriendlyArguments {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return { args, refusal: null };
  const refusals: string[] = [];
  const walk = (value: unknown, schemas: JsonSchema[], path: string): unknown => {
    if (typeof value === 'string') {
      const kinds = schemas.map(kindOf).filter((kind): kind is FieldKind => kind !== null);
      return kinds.length ? friendlyValue(value, kinds[0], path, refusals) : value;
    }
    if (Array.isArray(value)) {
      const items = schemas.flatMap((item) => itemSchemas(item));
      if (!items.length) return value;
      let changed = false;
      const next = value.map((item, index) => { const read = walk(item, items, `${path}[${index}]`); if (read !== item) changed = true; return read; });
      return changed ? next : value;
    }
    if (value && typeof value === 'object') {
      let changed = false;
      const next: Record<string, unknown> = Object.create(null);
      for (const [key, item] of Object.entries(value)) {
        const read = walk(item, schemas.flatMap((parent) => propertySchemas(parent, key)), path ? `${path}.${key}` : key);
        if (read !== item) changed = true;
        next[key] = read;
      }
      return changed ? next : value;
    }
    return value;
  };
  const next = walk(args, [jsonSchemaOf(schema)], '');
  return { args: next, refusal: refusals.length ? [...new Set(refusals)].slice(0, 3).join(' ') : null };
}

function friendlyValue(value: string, field: FieldKind, path: string, refusals: string[]): string {
  switch (field.kind) {
    case 'enum': {
      if (field.values.includes(value)) return value;
      const wanted = value.trim().toLowerCase();
      const matches = field.values.filter((option) => option.toLowerCase() === wanted);
      return matches.length === 1 ? matches[0] : value;
    }
    case 'date': {
      if (/^\d{4}-\d{2}-\d{2}$/u.test(value)) return value;
      const read = readFullDate(value);
      if (read && 'ambiguous' in read) { refusals.push(DATE_ORDER_REFUSAL(path)); return value; }
      return read ? read.value : value;
    }
    case 'month-day': {
      if (/^\d{2}-\d{2}$/u.test(value)) return value;
      return readMonthDay(value) ?? value;
    }
    case 'clock': {
      if (/^\d{2}:\d{2}$/u.test(value)) return value;
      return readClock(value) ?? value;
    }
    case 'zone': {
      if (isZoneAbbreviation(value)) refusals.push(ZONE_REFUSAL(path));
      return value;
    }
  }
}

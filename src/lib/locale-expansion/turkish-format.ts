/**
 * Turkish formatting hooks for the held Turkish pages (ZOD-533). Nothing here
 * is imported by a released page: the one caller is the held /tr/birth-chart/
 * pilot (src/locale-pages/tr/birth-chart.astro), which is built only under
 * PUBLIC_LOCALE_EXPANSION_PREVIEW=tr.
 *
 * The rules come from docs/i18n/staging/tr/COPY-DECK.md, sections 2, 4 and 6:
 *
 * - Dates and times come from Intl for tr-TR: "8 Ekim 1995", "8 Ekim 1995
 *   Pazar" (weekday last), "08.10.1995", and a 24-hour clock, "14:00".
 * - Decimals take a comma ("1,3°"), thousands a full stop ("1.234").
 * - The percent sign comes before the number with no space ("%72"), so the
 *   reading confidence label reads "Yorum netliği %72".
 * - Degrees join the number with no space ("15°"), and the minutes follow
 *   after one space ("15° 01′").
 * - Ranges are written in words ("21 Mart ile 19 Nisan arası"): Intl's
 *   formatRange puts an en dash between thin spaces, and Turkish copy carries
 *   no dashes at all.
 * - Sign names carry their case endings after an apostrophe, taken from the
 *   glossary as written, never built by code ("Koç'ta", "Yengeç'te").
 *
 * The casing helpers live in src/lib/i18n/turkish-case.ts (R0, ZOD-514); they
 * are re-exported here so a Turkish page imports its hooks from one place.
 */
import { capitalizeTr, compareTr, lowerTr, sortTr, upperTr } from '../i18n/turkish-case';

export { capitalizeTr, compareTr, lowerTr, sortTr, upperTr };

/** The Intl locale every Turkish number, date and list is formatted with. */
export const TURKISH_INTL_LOCALE = 'tr-TR';

/** "Reading confidence" in Turkish, approved by delegation on 2026-12-14 (ZOD-514, docs/visibility/samples/review-2026-12-14/locale-tr-r0.md). */
export const TURKISH_READING_CONFIDENCE_LABEL = 'Yorum netliği';

/** Em and en dashes, and the other dash characters a Turkish string must never carry. */
const DASHES = /[\u2012-\u2015\u2212]/u;

/** Throw when Turkish copy carries a dash; every Turkish formatter's output goes through this. */
export function assertNoDashTr(text: string): string {
  if (DASHES.test(text)) throw new Error(`Turkish copy carries a dash: ${JSON.stringify(text)}`);
  return text;
}

// ── Dates and times ──

export interface TurkishDateOptions {
  /** IANA zone the wall date is read in. Defaults to UTC, so a build prints the same day anywhere. */
  timeZone?: string;
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

function formatter(key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const cacheKey = `${key}|${options.timeZone}`;
  let cached = dateFormatters.get(cacheKey);
  if (!cached) {
    cached = new Intl.DateTimeFormat(TURKISH_INTL_LOCALE, options);
    dateFormatters.set(cacheKey, cached);
  }
  return cached;
}

const zone = (options?: TurkishDateOptions) => options?.timeZone ?? 'UTC';

/** "8 Ekim 1995" */
export function formatDateTr(date: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(formatter('long', { day: 'numeric', month: 'long', year: 'numeric', timeZone: zone(options) }).format(date));
}

/** "8 Ekim 1995 Pazar": the weekday comes last in Turkish. */
export function formatFullDateTr(date: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(formatter('full', { dateStyle: 'full', timeZone: zone(options) }).format(date));
}

/** "8 Ekim": a day and month, for ranges and recurring dates. */
export function formatDayMonthTr(date: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(formatter('day-month', { day: 'numeric', month: 'long', timeZone: zone(options) }).format(date));
}

/** "08.10.1995", for tables. */
export function formatTableDateTr(date: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(formatter('table', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: zone(options) }).format(date));
}

/** "14:00" and "09:05": a 24-hour clock, never am or pm. */
export function formatTimeTr(date: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(formatter('time', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone(options) }).format(date));
}

/**
 * "21 Mart ile 19 Nisan arası". A range in words, never Intl's formatRange,
 * whose output puts an en dash between the two ends.
 */
export function formatDateRangeTr(start: Date, end: Date, options?: TurkishDateOptions): string {
  return assertNoDashTr(`${formatDayMonthTr(start, options)} ile ${formatDayMonthTr(end, options)} arası`);
}

// ── Numbers, degrees and percentages ──

/** "1,3" and "1.234": Turkish decimal comma and thousands full stop. */
export function formatNumberTr(value: number, fractionDigits = 0): string {
  if (!Number.isFinite(value)) throw new Error(`formatNumberTr: not a finite number (${value})`);
  return new Intl.NumberFormat(TURKISH_INTL_LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/** "1,3°": an orb or a distance in degrees, with no space before the sign. */
export function formatDegreesTr(value: number, fractionDigits = 1): string {
  return `${formatNumberTr(value, fractionDigits)}°`;
}

/**
 * "15° 01′": a position within its sign, from an ecliptic longitude. Whole
 * degrees and whole minutes, truncated as the English sample prints them, so
 * a planet at 15.999° reads 15° 59′ and never rounds into the next degree.
 */
export function formatSignDegreeTr(longitude: number): string {
  if (!Number.isFinite(longitude)) throw new Error(`formatSignDegreeTr: not a finite longitude (${longitude})`);
  const within = ((longitude % 30) + 30) % 30;
  const whole = Math.floor(within);
  const minutes = Math.min(59, Math.floor((within - whole) * 60));
  return `${whole}° ${String(minutes).padStart(2, '0')}′`;
}

/** "41,88° K, 87,63° B": latitude and longitude with Turkish compass letters. */
export function formatCoordinatesTr(latitude: number, longitude: number): string {
  const lat = `${formatDegreesTr(Math.abs(latitude), 2)} ${latitude >= 0 ? 'K' : 'G'}`;
  const lon = `${formatDegreesTr(Math.abs(longitude), 2)} ${longitude >= 0 ? 'D' : 'B'}`;
  return `${lat}, ${lon}`;
}

/**
 * "%72": the percent sign before the number, with no space, as Intl writes
 * it for tr-TR. Takes a whole percentage (72), not a fraction (0.72).
 */
export function formatPercentTr(percent: number): string {
  if (!Number.isFinite(percent)) throw new Error(`formatPercentTr: not a finite percentage (${percent})`);
  const text = new Intl.NumberFormat(TURKISH_INTL_LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100);
  // Intl has written "%72" for tr-TR since ICU 4; a runtime that ever moved the
  // sign or put a space after it would print copy the deck forbids.
  if (!/^%\d/u.test(text)) throw new Error(`formatPercentTr: unexpected Intl output ${JSON.stringify(text)}`);
  return text;
}

/** "Yorum netliği %70": the Turkish reading confidence label (src/ai-tools/reading-confidence.ts). */
export function readingConfidenceTextTr(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 100) throw new Error(`readingConfidenceTextTr: not a whole percentage (${value})`);
  return `${TURKISH_READING_CONFIDENCE_LABEL} ${formatPercentTr(value)}`;
}

/** "Ayşe, Mehmet ve Zeynep": no comma before "ve". */
export function formatListTr(items: readonly string[]): string {
  return new Intl.ListFormat(TURKISH_INTL_LOCALE, { type: 'conjunction' }).format(items);
}

// ── Houses ──

const HOUSE_ORDINALS = ['birinci', 'ikinci', 'üçüncü', 'dördüncü', 'beşinci', 'altıncı', 'yedinci', 'sekizinci', 'dokuzuncu', 'onuncu', 'on birinci', 'on ikinci'] as const;

function houseIndex(house: number): number {
  if (!Number.isInteger(house) || house < 1 || house > 12) throw new Error(`Turkish house: not a house number (${house})`);
  return house - 1;
}

/** "7. ev": the short ordinal, for tables and labels. */
export function houseShortTr(house: number): string {
  houseIndex(house);
  return `${house}. ev`;
}

/** "yedinci ev": the ordinal in words, for prose. */
export function houseOrdinalTr(house: number): string {
  return `${HOUSE_ORDINALS[houseIndex(house)]} ev`;
}

// ── Signs, planets and aspects ──

export type TurkishSignSlug = 'aries' | 'taurus' | 'gemini' | 'cancer' | 'leo' | 'virgo' | 'libra' | 'scorpio' | 'sagittarius' | 'capricorn' | 'aquarius' | 'pisces';

export interface TurkishSignForms {
  /** "Koç" */
  name: string;
  /** "Koç'ta": in the sign. */
  locative: string;
  /** "Koç'a": to the sign. */
  dative: string;
  /** "Koç'un": of the sign. */
  genitive: string;
  /** "Koç burcu": the name for titles and first mentions. */
  burcu: string;
  /** "Koç burcunda": in the sign, with "burcu". */
  inBurcu: string;
}

/**
 * The twelve signs in their Turkish cases, as docs/i18n/staging/tr/glossary.json
 * writes them (turkish-format.test.ts holds this table to that file). The
 * endings follow vowel harmony and the voiceless consonants (Fıstıkçı Şahap),
 * and the root consonant is written unsoftened before the apostrophe.
 */
export const TURKISH_SIGNS: Readonly<Record<TurkishSignSlug, TurkishSignForms>> = Object.freeze({
  aries: { name: 'Koç', locative: "Koç'ta", dative: "Koç'a", genitive: "Koç'un", burcu: 'Koç burcu', inBurcu: 'Koç burcunda' },
  taurus: { name: 'Boğa', locative: "Boğa'da", dative: "Boğa'ya", genitive: "Boğa'nın", burcu: 'Boğa burcu', inBurcu: 'Boğa burcunda' },
  gemini: { name: 'İkizler', locative: "İkizler'de", dative: "İkizler'e", genitive: "İkizler'in", burcu: 'İkizler burcu', inBurcu: 'İkizler burcunda' },
  cancer: { name: 'Yengeç', locative: "Yengeç'te", dative: "Yengeç'e", genitive: "Yengeç'in", burcu: 'Yengeç burcu', inBurcu: 'Yengeç burcunda' },
  leo: { name: 'Aslan', locative: "Aslan'da", dative: "Aslan'a", genitive: "Aslan'ın", burcu: 'Aslan burcu', inBurcu: 'Aslan burcunda' },
  virgo: { name: 'Başak', locative: "Başak'ta", dative: "Başak'a", genitive: "Başak'ın", burcu: 'Başak burcu', inBurcu: 'Başak burcunda' },
  libra: { name: 'Terazi', locative: "Terazi'de", dative: "Terazi'ye", genitive: "Terazi'nin", burcu: 'Terazi burcu', inBurcu: 'Terazi burcunda' },
  scorpio: { name: 'Akrep', locative: "Akrep'te", dative: "Akrep'e", genitive: "Akrep'in", burcu: 'Akrep burcu', inBurcu: 'Akrep burcunda' },
  sagittarius: { name: 'Yay', locative: "Yay'da", dative: "Yay'a", genitive: "Yay'ın", burcu: 'Yay burcu', inBurcu: 'Yay burcunda' },
  capricorn: { name: 'Oğlak', locative: "Oğlak'ta", dative: "Oğlak'a", genitive: "Oğlak'ın", burcu: 'Oğlak burcu', inBurcu: 'Oğlak burcunda' },
  aquarius: { name: 'Kova', locative: "Kova'da", dative: "Kova'ya", genitive: "Kova'nın", burcu: 'Kova burcu', inBurcu: 'Kova burcunda' },
  pisces: { name: 'Balık', locative: "Balık'ta", dative: "Balık'a", genitive: "Balık'ın", burcu: 'Balık burcu', inBurcu: 'Balık burcunda' },
});

function signForms(slug: string): TurkishSignForms {
  const forms = (TURKISH_SIGNS as Record<string, TurkishSignForms | undefined>)[slug];
  if (!forms) throw new Error(`Turkish sign: unknown slug "${slug}"`);
  return forms;
}

/** "Koç" */
export function signNameTr(slug: string): string {
  return signForms(slug).name;
}

/** "Koç'ta": the sign in the locative, for "Mars Koç'ta" (mirrors signInRu). */
export function signInTr(slug: string): string {
  return signForms(slug).locative;
}

/** "Koç burcu": titles, headings and first mentions. */
export function signBurcuTr(slug: string): string {
  return signForms(slug).burcu;
}

/** "Koç burcunu oku": the sign-guide link, verb last as Turkish orders it. */
export function signGuideLinkTr(slug: string): string {
  return `${signForms(slug).burcu}nu oku`;
}

export type TurkishBody = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto' | 'North Node' | 'South Node' | 'Rising';

/** Planet names as the glossary writes them ("Plüton", never "Plüto"). */
export const TURKISH_BODIES: Readonly<Record<TurkishBody, string>> = Object.freeze({
  Sun: 'Güneş',
  Moon: 'Ay',
  Mercury: 'Merkür',
  Venus: 'Venüs',
  Mars: 'Mars',
  Jupiter: 'Jüpiter',
  Saturn: 'Satürn',
  Uranus: 'Uranüs',
  Neptune: 'Neptün',
  Pluto: 'Plüton',
  'North Node': 'Kuzey Ay Düğümü',
  'South Node': 'Güney Ay Düğümü',
  Rising: 'Yükselen',
});

export function bodyNameTr(body: string): string {
  const name = (TURKISH_BODIES as Record<string, string | undefined>)[body];
  if (!name) throw new Error(`Turkish body: unknown body "${body}"`);
  return name;
}

/** "Mars Koç'ta": a body in a sign, with the sign's own locative ending. */
export function bodyInSignTr(body: string, slug: string): string {
  return `${bodyNameTr(body)} ${signInTr(slug)}`;
}

export type TurkishAspect = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';

/** "Üçgen" and "Karşıt" rather than the loanwords trigon and opozisyon. */
export const TURKISH_ASPECTS: Readonly<Record<TurkishAspect, string>> = Object.freeze({
  conjunction: 'Kavuşum',
  sextile: 'Sekstil',
  square: 'Kare',
  trine: 'Üçgen',
  opposition: 'Karşıt',
});

export function aspectNameTr(type: string): string {
  const name = (TURKISH_ASPECTS as Record<string, string | undefined>)[type];
  if (!name) throw new Error(`Turkish aspect: unknown aspect "${type}"`);
  return name;
}

/**
 * The example January on the almanac's first screen
 * (src/components/yearbook/SpecimenFolio.astro): a true January 2027 for one
 * chart the site already publishes, worked out by the same three
 * calculations and the same composer the island runs for a reader
 * (src/islands/Yearbook2027.tsx), so the hero shows the words a visitor
 * would get before anyone types a birth date.
 *
 * Build time only. scripts/build-yearbook-specimen.mjs runs it on the
 * browser's ephemeris (astronomy-engine, what the island computes on) and
 * commits the answer as src/data/yearbook-specimen.json;
 * src/lib/yearbook/specimen.test.ts works it out again and fails when the
 * answer moves. The days are counted on the UTC clock, as the page's twelve
 * chapters are.
 *
 * The chart is a published People page's (src/data/people.json, an indexed
 * page of someone no longer living), chosen for a January that shows what a
 * month holds: a focus month with two turning points of its own. Its birth
 * time is unknown, so it is cast for noon at the birthplace, as the island
 * casts a birth date given without a time. The folio never names the person,
 * and the file holds only what the folio prints: no name, birth date, birth
 * time or birthplace.
 */
import eclipsesData from '../../data/eclipses.json';
import skyData from '../../data/sky.json';
import ingressesData from '../../data/ingresses.json';
import peopleData from '../../data/people.json';
import { computeChart } from '../engine/full';
import type { GoodDaysClock } from '../good-days/find';
import type { EclipseRecord } from '../upcoming';
import { refineIngressWindows, refineRetrogradeWindows } from '../nasa-instants';
import { generalSky, SLOW_PLANETS, type IngressWindowRecord } from '../year-sky/general';
import { yearWindow } from '../year-sky/edition';
import { personalYear } from '../year-sky/moments';
import { scanYearSky, type YearSkyNatal } from '../year-sky/scan';
import { composeAlmanac } from './compose';
import { almanacMonthDays, almanacYearScore } from './compute';
import { almanacWords, type MonthCharacter } from './copy';
import { ALMANAC_YEAR, almanacSiteLocale, FREE_MONTH, type AlmanacLocale, type AlmanacPageLocale } from './edition';

/** The People page whose chart the example reads. Named here only; never on the folio or in the file. */
export const SPECIMEN_PERSON = 'amelia-earhart';
/** The clock the example's days are counted on, as the page's chapters count theirs. */
export const SPECIMEN_ZONE = 'UTC';
/** Today for the finder's age checks only; fixed so the example is the same on every build. */
const SPECIMEN_TODAY = '2026-12-08';

export const SPECIMEN_SCHEMA = 'zodiacs.yearbook-specimen.v1';

export interface SpecimenTurn {
  /** The local date, or null for a window already under way as the year opens. */
  date: string | null;
  when: string;
  body: string;
  title: string;
  detail: string;
  personal: boolean;
}

export interface YearbookSpecimen {
  schema: typeof SPECIMEN_SCHEMA;
  /** How it was worked out, for whoever reads the file. */
  ephemeris: 'astronomy-engine';
  zone: typeof SPECIMEN_ZONE;
  /** The month the folio shows (0 is January). */
  month: number;
  /** "Sun in Aquarius": the chart the reading is read from, by its signs alone. */
  signs: string;
  confidence: number;
  timeKnown: boolean;
  score: number;
  character: MonthCharacter;
  takeaway: string;
  focus: { date: string; verdict: string | null }[];
  reset: { date: string }[];
  turns: SpecimenTurn[];
  /** The turning point the folio shows: the month's largest of the chart's own, by Your 2027 sky's weight; null for none. */
  lead: number | null;
}

const PLANETS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);

interface PersonRecord {
  slug: string;
  birthDate: { storedValue: string };
  birthPlace: { timeZone: string };
  computation: { utcInstant: string; latitude: number; longitude: number };
}

/** The page's own tables, refined as the page refines them (src/pages/2027-yearbook/index.astro). */
function pageSky(locale: AlmanacLocale) {
  const { from, to } = yearWindow(ALMANAC_YEAR);
  const eclipses = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
  const ingresses = refineIngressWindows((ingressesData as { windows: IngressWindowRecord[] }).windows);
  const sky = generalSky({ eclipses, retrogrades: refineRetrogradeWindows(skyData.retrogrades), ingresses }, almanacSiteLocale(locale), ALMANAC_YEAR);
  return {
    sky,
    eclipses: eclipses.filter((e) => Date.parse(e.peak) >= from.getTime() && Date.parse(e.peak) < to.getTime()),
    ingresses: ingresses.filter((window) => (SLOW_PLANETS as readonly string[]).includes(window.planet)
      && Date.parse(window.to) >= from.getTime() && Date.parse(window.from) < to.getTime()),
  };
}

/**
 * The example January for a published chart: the island's own steps, in its
 * order, for a birth date given without a time.
 */
export async function composeSpecimen(clock: GoodDaysClock, slug: string = SPECIMEN_PERSON, locale: AlmanacLocale = 'en'): Promise<YearbookSpecimen> {
  const W = almanacWords(locale);
  const person = (peopleData as unknown as { people: PersonRecord[] }).people.find((entry) => entry.slug === slug);
  if (!person) throw new RangeError(`No published chart for ${slug}.`);
  const { sky, eclipses, ingresses } = pageSky(locale);
  const chart = computeChart({
    utc: new Date(person.computation.utcInstant),
    latitude: person.computation.latitude,
    longitude: person.computation.longitude,
    houseSystem: 'whole',
    timeKnown: false,
  });
  const natal: YearSkyNatal = {
    bodies: chart.bodies.filter((b) => PLANETS.has(b.body)).map(({ body, lon }) => ({ body, lon })),
    asc: null,
    mc: null,
    utc: chart.input.utc.toISOString(),
    timeKnown: false,
  };
  const personal = personalYear(scanYearSky(natal, ALMANAC_YEAR, sky.retrogrades), natal, { eclipses, ingresses }, almanacSiteLocale(locale));
  const score = almanacYearScore(natal.utc, natal.timeKnown);
  const days = await almanacMonthDays(FREE_MONTH, {
    birth: { date: person.birthDate.storedValue, zone: person.birthPlace.timeZone },
    zone: SPECIMEN_ZONE,
    today: SPECIMEN_TODAY,
  }, clock);
  const edition = composeAlmanac({
    score,
    personal,
    general: sky.moments,
    days: new Map([[FREE_MONTH, days]]),
    unlocked: false,
    zone: SPECIMEN_ZONE,
    minor: false,
    locale,
  });
  const spread = edition.months[FREE_MONTH].spread!;
  if (typeof spread.days !== 'object') throw new Error('The example month has no days.');
  const weight = (key: string) => personal.moments.find((moment) => key.startsWith(`${moment.id}|`))?.weight ?? 0;
  let lead: number | null = null;
  spread.turns.forEach((turn, index) => {
    if (!turn.personal || !turn.date) return;
    if (lead === null || weight(turn.key) > weight(spread.turns[lead].key)) lead = index;
  });
  return {
    schema: SPECIMEN_SCHEMA,
    ephemeris: 'astronomy-engine',
    zone: SPECIMEN_ZONE,
    month: FREE_MONTH,
    signs: W.coverSigns(edition.signs),
    confidence: spread.confidence,
    timeKnown: edition.timeKnown,
    score: spread.score,
    character: spread.character,
    takeaway: spread.takeaway,
    focus: spread.days.focus.map((day) => ({ date: day.date, verdict: day.verdict })),
    reset: spread.days.reset.map((day) => ({ date: day.date })),
    turns: spread.turns.map((turn) => ({ date: turn.date, when: turn.when, body: turn.body, title: turn.title, detail: turn.detail, personal: turn.personal })),
    lead,
  };
}

/** The file as the script writes it: two-space JSON and a closing newline. */
export function specimenFile(specimen: YearbookSpecimen): string {
  return `${JSON.stringify(specimen, null, 2)}\n`;
}

/** The translated pages' example Januaries, by language: the same chart and the same days, said in each language. */
export type LocalSpecimens = Record<Exclude<AlmanacPageLocale, 'en'>, YearbookSpecimen>;

/** The languages whose example January is committed beside this file (./specimen-locales.json). */
export const SPECIMEN_LOCALES = ['es', 'pt', 'fr', 'it'] as const satisfies readonly Exclude<AlmanacPageLocale, 'en'>[];

/**
 * Every translated page's example January. Each language's words must be
 * loaded first (./copy-{es,pt,fr,it}.ts and Your 2027 sky's own).
 */
export async function composeLocalSpecimens(clock: GoodDaysClock, slug: string = SPECIMEN_PERSON): Promise<LocalSpecimens> {
  const out = {} as LocalSpecimens;
  for (const locale of SPECIMEN_LOCALES) out[locale] = await composeSpecimen(clock, slug, locale);
  return out;
}

/** ./specimen-locales.json as it is written: two-space JSON and a closing newline. */
export function localSpecimensFile(specimens: LocalSpecimens): string {
  return `${JSON.stringify(specimens, null, 2)}\n`;
}

/**
 * The chart image a People page offers (ZOD-399): the share sheet drawn from
 * the page's own published record, never from a new calculation. It names the
 * person and gives the public birth date and place, as the page does; its
 * positions are the record's noon reference, its aspects the ones that hold
 * across the whole civil day, and every sign the record leaves open (the Moon
 * or a planet that changed sign that day) is said to be open.
 */
import type { Aspect, BodyName, BodyPosition, Chart } from './engine/types';
import type { PersonRecord } from './people';
import { ASPECTS, separation } from './engine/aspects';
import { fullDegree } from './people-degrees';
import { SIGNS } from './signs';
import type { ChartSheetBirthDetails, ChartSheetOpenSign, ShareCardOptions } from './share-card';

/** The fields of a People record the chart image reads. */
export type PersonSheetRecord = Pick<PersonRecord,
  'slug' | 'displayName' | 'birthDate' | 'birthPlace' | 'computation' | 'placements'
  | 'aspectsStableAcrossCivilDay' | 'moon' | 'reviewedAtUtc'> & {
  copy: { blocks: readonly { facts: readonly string[] }[] };
};

/**
 * A placement's longitude from the full degree the page prints from
 * (people-degrees.json, rounded once), not the record's 0.01° copy, which
 * would print some arcminutes one off. Both are the record's own values.
 */
function personLongitude(slug: string, placement: PersonSheetRecord['placements'][number]): number {
  const degree = fullDegree(slug, placement.body);
  const signIndex = SIGNS.findIndex((sign) => sign.slug === placement.sign);
  if (degree === null || signIndex < 0) return placement.longitude;
  return signIndex * 30 + degree;
}

/**
 * Pages that disclose a published birth time the record does not use. The
 * person page shows that record (`publishedTimeRecord` in
 * src/pages/people/[slug].astro); people-chart-sheet.test.ts holds the two
 * lists equal.
 */
export const PEOPLE_WITH_PUBLISHED_TIME_RECORD: ReadonlySet<string> = new Set(['frida-kahlo']);

/**
 * Records with a known error the image would carry under the person's name,
 * left off until the record is corrected: Roberto Clemente's birthplace is
 * given as Italy (Q38), where he was born in Carolina, Puerto Rico.
 */
export const PEOPLE_RECORDS_UNDER_REVIEW: ReadonlySet<string> = new Set(['roberto-clemente']);

/**
 * Whether the page offers the chart image. Not where the page qualifies a
 * fact the image would state plainly: an adopted, uncertain birth date; a
 * place that is only the calculation's reference location; coordinates taken
 * from a larger area than the recorded birthplace; or a published birth time
 * the record does not use (the image would say the time is unknown).
 */
export function personSheetOffered(person: Pick<PersonRecord, 'slug' | 'sourceReview' | 'birthPlace'>): boolean {
  const status = person.sourceReview?.status;
  if (status === 'adopted-date' || status === 'reference-location') return false;
  if ((person.birthPlace.coordinates?.escalationSteps ?? 0) > 0) return false;
  if (PEOPLE_RECORDS_UNDER_REVIEW.has(person.slug)) return false;
  return !PEOPLE_WITH_PUBLISHED_TIME_RECORD.has(person.slug);
}

/** The record's own data as a chart the sheet can draw: noon positions, no angles or houses. */
export function personSheetChart(person: PersonSheetRecord): Chart {
  const bodies: BodyPosition[] = person.placements.map((placement) => ({
    body: placement.body as BodyName,
    lon: personLongitude(person.slug, placement),
    lat: 0,
    speed: placement.speedPerDay,
    // A planet that turned during the day is drawn with no direction (no Rx);
    // the note names it as open, as the page does.
    retrograde: placement.retrograde && placement.retrogradeStableAcrossDay !== false,
  }));
  // Each orb is measured between the two full-degree positions the image
  // prints, so the grid is not rounded twice either; the aspect and whether
  // it applies are the record's.
  const longitude = new Map(bodies.map((body) => [body.body, body.lon]));
  // Where the day leaves the Moon's sign open the page names no Moon degree,
  // so the Moon's aspects, whose noon orbs would give one, are left out.
  const stable = person.moon.uncertain
    ? person.aspectsStableAcrossCivilDay.filter((aspect) => aspect.a !== 'Moon' && aspect.b !== 'Moon')
    : person.aspectsStableAcrossCivilDay;
  const aspects: Aspect[] = stable.map((aspect) => {
    const angle = ASPECTS.find((definition) => definition.type === aspect.type)?.angle;
    const a = longitude.get(aspect.a as BodyName);
    const b = longitude.get(aspect.b as BodyName);
    const orb = angle === undefined || a === undefined || b === undefined
      ? aspect.orb
      : Math.abs(separation(a, b) - angle);
    return {
      a: aspect.a as BodyName,
      b: aspect.b as BodyName,
      type: aspect.type,
      orb,
      applying: aspect.applying,
    };
  });
  return {
    input: {
      utc: new Date(person.computation.utcInstant),
      latitude: person.computation.latitude,
      longitude: person.computation.longitude,
      houseSystem: 'placidus',
      timeKnown: false,
    },
    bodies,
    angles: null,
    houses: null,
    aspects,
    flags: [],
    engineVersion: 'astronomy-engine',
    moonSignCandidates: person.moon.uncertain
      ? [person.moon.signAtCivilDayStart, person.moon.signAtCivilDayEnd].flatMap((sign) => (sign ? [sign] : []))
      : [person.moon.sign],
  };
}

/** Every body whose sign the record leaves open, with the signs at the start and end of the civil day. */
export function personOpenSigns(person: PersonSheetRecord): ChartSheetOpenSign[] {
  const open: ChartSheetOpenSign[] = [];
  if (person.moon.uncertain && person.moon.signAtCivilDayStart && person.moon.signAtCivilDayEnd) {
    open.push({ body: 'Moon', from: person.moon.signAtCivilDayStart, to: person.moon.signAtCivilDayEnd });
  }
  for (const block of person.copy.blocks) {
    for (const fact of block.facts) {
      const match = /^sign-uncertain:([^:]+):([a-z]+):([a-z]+)$/u.exec(fact);
      if (!match || match[1] === 'Moon' || open.some((entry) => entry.body === match[1])) continue;
      open.push({ body: match[1] as BodyName, from: match[2], to: match[3] });
    }
  }
  return open;
}

/** The sheet's options for a person: their name, and the public birth date and place the page prints. */
export function personSheetOptions(person: PersonSheetRecord): ShareCardOptions {
  const birthDetails: ChartSheetBirthDetails = {
    date: person.birthDate.displayedDate,
    time: person.computation.civilTime,
    timeKnown: false,
    city: withoutDashes(person.birthPlace.entityLabel),
    country: person.birthPlace.country ? withoutDashes(person.birthPlace.country.label) : undefined,
    timezone: person.computation.timeZone,
  };
  return {
    variant: 'sheet',
    locale: 'en',
    hideBirthDetails: false,
    birthDetails,
    title: withoutDashes(person.displayName),
    // Bodies that turned during the day, whose direction the page leaves open.
    openDirections: person.placements
      .filter((placement) => placement.retrogradeStableAcrossDay === false)
      .map((placement) => placement.body as BodyName),
    // The pages never say whether an aspect applies or separates.
    aspectMotion: false,
    // The grid is the record's aspects that hold for the whole civil day, as
    // the page's are ("Every angle named here holds for the whole of that day").
    aspectsHeldAllDay: true,
    moonAspects: !person.moon.uncertain,
    openSigns: personOpenSigns(person),
  };
}

/**
 * The image prints no en or em dash. One source label has one (Wikidata's
 * "Yale – New Haven Hospital"), so a dash between words becomes a hyphen.
 */
function withoutDashes(text: string): string {
  return text.replace(/\s*[\u2013\u2014]\s*/gu, '-');
}

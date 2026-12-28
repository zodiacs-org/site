/**
 * What an English birth chart opens with on a phone (ChartReveal.tsx): Sun,
 * Moon and Rising as the full result shows them, each with the first sentence
 * of the site's own reading, and the aspects a reading of this chart may name
 * (also drawn by the chart reader, src/lib/chart-words). Pure: it reads the
 * computed chart and adds no reading of its own.
 */
import type { Aspect, Chart } from './engine/types';
import { formatLongitude, signForLongitude } from './signs';
import { settledSignIndex } from './profile/settled-signs';
import { moonAspectsUnsettled, moonCandidates, moonDegreeUnsettled } from './moon-certainty';

export type PlacementKind = 'sun' | 'moon' | 'rising';

/** A placement the chart settles: its sign, its degree when that is settled too, and one sentence. */
export interface SignCard {
  kind: PlacementKind;
  state: 'sign';
  slug: string;
  /** `formatLongitude`, as the result's cards print it; null when only the sign is settled. */
  degree: string | null;
  line: string;
}

/** The Moon without a birth time on a date it changed sign: the two signs it held that day. */
export interface EitherCard {
  kind: 'moon';
  state: 'either';
  candidates: readonly string[];
}

/** A placement only a birth time can give. */
export interface NeedsTimeCard {
  kind: PlacementKind;
  state: 'needs-time';
}

export type PlacementCard = SignCard | EitherCard | NeedsTimeCard;

/**
 * The first sentence of an interpretation: the card's one line. Every
 * big-three reading is two or three sentences, and the first stands alone.
 */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^[\s\S]*?[.!?](?=\s+[A-Z\u201c"']|$)/u.exec(trimmed);
  return (match ? match[0] : trimmed).trim();
}

/**
 * Aspects between the ten planets that a reading may name for this chart. The
 * lunar nodes stay out, and without a birth time so does the Moon, because
 * its degree is not settled.
 */
export function readableAspects(chart: Chart): Aspect[] {
  const moonOut = moonAspectsUnsettled(chart);
  return chart.aspects.filter((aspect) => !aspect.a.includes('Node') && !aspect.b.includes('Node')
    && (!moonOut || (aspect.a !== 'Moon' && aspect.b !== 'Moon')));
}

/**
 * The placements as the result's three cards show them (`heroCards` in
 * ChartCalculator): the Sun only when its sign is settled, the Moon by its
 * verified candidates, the rising sign only with a birth time.
 */
export function placementCards(
  chart: Chart,
  read: (kind: PlacementKind, slug: string) => string,
): [PlacementCard, PlacementCard, PlacementCard] {
  const sun = chart.bodies.find((body) => body.body === 'Sun');
  const moon = chart.bodies.find((body) => body.body === 'Moon');
  const asc = chart.angles?.asc ?? null;
  const signCard = (kind: PlacementKind, lon: number, withDegree = true): SignCard => {
    const slug = signForLongitude(lon).slug;
    return { kind, state: 'sign', slug, degree: withDegree ? formatLongitude(lon) : null, line: firstSentence(read(kind, slug)) };
  };
  const sunCard: PlacementCard = sun && settledSignIndex('Sun', sun.lon, chart.input.timeKnown) !== null
    ? signCard('sun', sun.lon)
    : { kind: 'sun', state: 'needs-time' };
  const candidates = moonCandidates(chart);
  const moonCard: PlacementCard = moon && candidates.length === 1
    ? signCard('moon', moon.lon, !moonDegreeUnsettled(chart))
    : candidates.length === 2
      ? { kind: 'moon', state: 'either', candidates }
      : { kind: 'moon', state: 'needs-time' };
  const risingCard: PlacementCard = asc === null
    ? { kind: 'rising', state: 'needs-time' }
    : signCard('rising', asc);
  return [sunCard, moonCard, risingCard];
}

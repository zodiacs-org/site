/**
 * The five cards a phone reader swipes first when a full birth chart
 * finishes (ZOD-467): Sun, Moon, Rising, one thing that stands out, and the
 * whole chart. Pure: it reads the computed chart and the site's existing
 * interpretation text, and adds no reading of its own. The full result below
 * the cards is unchanged, and these cards say nothing it does not.
 *
 * Card 4, "One thing that stands out", follows one rule: the aspect the full
 * result's reading puts first under "Find your strongest push-pulls". Of the
 * major aspects between the ten planets (the lunar nodes left out), it is the
 * one with the smallest orb, where a contact with the Sun or the Moon counts
 * as 1.5 degrees tighter than it is (`topAspects` in natal.ts). Without a
 * birth time the Moon's degree is unsettled, so its aspects are left out, as
 * the reading leaves them out. The card's words are that aspect's sentence
 * from `natalAspectLine`, the reading's own.
 */
import type { Aspect, Chart } from './engine/types';
import { signForLongitude } from './signs';
import { formatLongitude } from './sign-labels';
import { settledSignIndex } from './profile/settled-signs';
import { moonAspectsUnsettled, moonCandidates, moonDegreeUnsettled } from './moon-certainty';
import { natalAspectLine, topAspects } from './natal';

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

export interface StandoutCard {
  aspect: Aspect;
  line: string;
}

export interface RevealCards {
  placements: [PlacementCard, PlacementCard, PlacementCard];
  /** Null only for a chart with no major aspect between its planets, which then shows four cards. */
  standout: StandoutCard | null;
  /** How many cards the row holds: five, or four without a standout. */
  count: 4 | 5;
}

/**
 * The first sentence of an interpretation: the card's one line. Every
 * big-three reading is two or three sentences, and the first stands alone.
 */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^[\s\S]*?[.!?](?=\s+[A-Z\u201c"']|$)/u.exec(trimmed);
  return (match ? match[0] : trimmed).trim();
}

/** Aspects between the ten planets that the reading may name for this chart. */
export function readableAspects(chart: Chart): Aspect[] {
  const moonOut = moonAspectsUnsettled(chart);
  return chart.aspects.filter((aspect) => !aspect.a.includes('Node') && !aspect.b.includes('Node')
    && (!moonOut || (aspect.a !== 'Moon' && aspect.b !== 'Moon')));
}

/** Card 4's rule, documented above: the reading's first aspect, or null when there is none. */
export function standoutAspect(chart: Chart): Aspect | null {
  return topAspects(readableAspects(chart), 1)[0] ?? null;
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

export function revealCards(
  chart: Chart,
  read: (kind: PlacementKind, slug: string) => string,
): RevealCards {
  const aspect = standoutAspect(chart);
  const standout = aspect ? { aspect, line: natalAspectLine(aspect.a, aspect.type, aspect.b) } : null;
  return { placements: placementCards(chart, read), standout, count: standout ? 5 : 4 };
}

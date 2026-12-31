/**
 * Today's reading for a saved chart, from the committed daily sky. The Sun
 * and Moon's houses come first when the birth time is known (whole sign,
 * from the ascendant), then the closest aspects today's movers make to the
 * chart. The profile's Today card lists all of it; your page's header leads
 * with one line. Pure arithmetic over committed data: no ephemeris loads.
 */
import daily from '../../data/daily.json';
import { editionMoonPhase } from '../edition-moon';
import { isCurrentUtcEdition } from '../edition-freshness';
import { findInterAspects } from '../engine/synastry';
import { TRANSIT_ORB, transitLine } from '../transits';
import { houseLine, wholeSignHouseFromAsc, type DailyBody } from '../daily';
import { signForLongitude } from '../signs';
import { readingConfidence, readingConfidenceText, readingDetail } from '../../ai-tools/reading-confidence';
import type { SavedChart } from './schema';

const MOVERS = new Set(['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']);

export function todayReading(chart: SavedChart) {
  const natal = chart.summary.bodies.map(({ body, lon }) => ({ body, lon }));
  const sky = daily.bodies.filter((b) => MOVERS.has(b.body)).map(({ body, lon }) => ({ body, lon }));
  const hits = findInterAspects(sky, natal)
    .filter((a) => a.orb <= TRANSIT_ORB)
    .sort((x, y) => x.orb - y.orb)
    .slice(0, 4);

  // Real natal houses (whole sign from the ascendant) when the birth
  // time is known — the Sun and Moon read from YOUR rooms, not solar ones.
  let houseLines: ReturnType<typeof houseLine>[] = [];
  const asc = chart.summary.angles?.asc;
  if (chart.birth.timeKnown && asc != null && chart.summary.houseSystem === 'whole') {
    const ascSign = signForLongitude(asc).slug;
    houseLines = daily.bodies
      .filter((b) => b.body === 'Sun' || b.body === 'Moon')
      .map((b) => houseLine(b as DailyBody, wholeSignHouseFromAsc(b.sign, ascSign)));
  }
  return { hits, houseLines };
}

export interface TodayLead {
  /** The edition's date, YYYY-MM-DD. */
  date: string;
  /** The Moon's phase on that date, e.g. "Waxing Gibbous". */
  phase: string;
  text: string;
  /**
   * The line's reading confidence, by the site's one rule
   * (src/ai-tools/reading-confidence.ts): how much birth detail the chart
   * has, five more for a contact within one degree of a timed chart.
   */
  confidence: number;
  /** The same as the page prints it: "Reading confidence NN%". */
  confidenceLabel: string;
}

/**
 * The one line your page leads with: the Moon's house, which turns over
 * every two or three days, else today's closest aspect. Null on a day
 * with neither, when the Today card says the sky is quiet, and whenever
 * the committed edition is not the current UTC day: the lines say
 * "today", so an edition a late deploy left behind is not shown as one.
 */
export function todayLead(chart: SavedChart, now: Date = new Date()): TodayLead | null {
  if (!isCurrentUtcEdition(daily.date, now)) return null;
  const { hits, houseLines } = todayReading(chart);
  const moon = houseLines.find((line) => line.body === 'Moon');
  const timeKnown = chart.birth.timeKnown === true;
  const detail = readingDetail({
    hasDate: true,
    hasTime: timeKnown,
    // A house line stands on the ascendant, which a birthplace settled.
    hasPlace: chart.birth.place != null || chart.summary.angles != null,
  });
  const labelled = (text: string, confidence: number): TodayLead => (
    { date: daily.date, phase: editionMoonPhase(daily), text, confidence, confidenceLabel: readingConfidenceText(confidence) });
  if (moon) return labelled(moon.text, readingConfidence(detail));
  const hit = hits[0];
  if (!hit) return null;
  // As the personal day reads it: a date-only chart is never tight.
  const tight = timeKnown && hit.orb < 1;
  return labelled(transitLine(hit.a, hit.type, hit.b), readingConfidence(detail, tight));
}

export interface SavedSelfSummary {
  topContactHeadline: string;
  date: string;
}

/** Quiet one-line daily cue for an explicit saved self chart (Beat 3 handoff). */
export function getSavedSelfSummary(
  chart: SavedChart | null | undefined,
  now: Date = new Date(),
): SavedSelfSummary | null {
  if (!chart || chart.relationship !== 'self') return null;
  const lead = todayLead(chart, now);
  if (!lead) return null;
  return { topContactHeadline: lead.text, date: lead.date };
}

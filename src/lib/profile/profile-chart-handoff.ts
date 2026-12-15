import type { HouseSystem } from '../engine/types';
import type { City } from '../geo/search';
import { calendarUnknownCanApply, hasVerifiedSavedCalendarFlags } from '../time/saved-calendar';
import { explicitSelfChart, loadProfile } from './read-store';
import type { SavedChart } from './schema';

export interface ProfileChartRunInput {
  date: string;
  time: string;
  timeKnown: boolean;
  city: City;
  houseSystem: HouseSystem;
  subjectMode: 'self' | 'other';
  name?: string;
  fromSavedChart?: boolean;
  /** Saved `calendar-unknown` provenance when saved by engine 2.0.0+. */
  savedCalendarUnknown?: boolean;
}

/** Resolve only within the profile already admitted by the synchronous access guard. */
export function profileChartRunInput(
  charts: SavedChart[],
  chartId: string,
): ProfileChartRunInput | null {
  const chart = charts.find((candidate) => candidate.id === chartId);
  const place = chart?.birth.place;
  if (!chart || !place) return null;
  const verifiedCalendarFlags = hasVerifiedSavedCalendarFlags(chart.summary);
  return {
    date: chart.birth.date,
    time: chart.birth.time ?? '',
    timeKnown: chart.birth.timeKnown,
    city: { ...place, pop: 0 },
    houseSystem: chart.summary.houseSystem,
    // Only an explicit classification can grant the one-tap self-save path.
    // Legacy, unclassified charts remain in the safer people/naming flow.
    subjectMode: chart.relationship === 'self' ? 'self' : 'other',
    name: chart.name,
    fromSavedChart: true,
    ...(verifiedCalendarFlags ? {
      savedCalendarUnknown: calendarUnknownCanApply(chart.birth.date) && chart.summary.flags.includes('calendar-unknown'),
    } : {}),
  };
}

export function loadSelfChartId(): string | null {
  return explicitSelfChart(loadProfile().charts)?.id ?? null;
}

export function loadProfileChartRunInput(chartId: string): ProfileChartRunInput | null {
  return profileChartRunInput(loadProfile().charts, chartId);
}

/** The admitted saved chart, even when it has no birthplace and cannot be run yet. */
export function loadProfileChart(chartId: string): SavedChart | null {
  return loadProfile().charts.find((candidate) => candidate.id === chartId) ?? null;
}

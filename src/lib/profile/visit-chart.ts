import type { ShareChartInput } from '../share';
import type { SavedChart } from './schema';

export type Visit = {
  chart: SavedChart;
  oldStyle?: string;
  writtenJulianDate?: string;
  fold?: 'earlier' | 'later';
};

/** Use the choice made in the chart. An old visit without it cannot
 * specify which of two identical wall times to compare. */
export function visitComparisonInput(visit: Visit): ShareChartInput | null {
  const { birth, summary } = visit.chart;
  const place = birth.place;
  if (!place || (birth.timeKnown && summary.flags.includes('dst-fold') && !visit.fold)) return null;
  return {
    date: birth.date, time: birth.timeKnown ? birth.time : null, timeKnown: birth.timeKnown,
    ...(birth.timeKnown && visit.fold ? { fold: visit.fold } : {}),
    lat: place.lat, lon: place.lon, tz: place.tz, place: place.name || undefined,
    houseSystem: summary.houseSystem,
  };
}

declare global {
  interface Window {
    /** Set by visit-navigation.js once it has read this page's handoff. */
    zodiacsVisit?: {
      read(): Visit | null;
      clear(): void;
      remember(visit: Visit): void;
      resume(id?: string | null): boolean;
    };
    /** Loads visit-navigation.js once (VisitNavigation.astro). */
    zodiacsVisitLoad?: () => Promise<void>;
  }
}

/** A result finished before the handoff module arrived; only the latest is kept. */
let waiting: Visit | null = null;

/** Resolves when this page's handoff has been read, or could not be. */
export function loadVisit(): Promise<void> {
  return window.zodiacsVisitLoad?.() ?? Promise.resolve();
}

export function visitReading(): Visit | null {
  return typeof window === 'undefined' ? null : window.zodiacsVisit?.read() ?? null;
}

/** Check again with the resolved self id before opening a returning chart. */
export function resumeChart(id?: string | null): boolean {
  return window.zodiacsVisit?.resume(id) ?? false;
}

export function rememberVisit(visit: Visit): void {
  if (window.zodiacsVisit) return window.zodiacsVisit.remember(visit);
  waiting = visit;
  void loadVisit().then(() => {
    if (waiting !== visit) return;
    waiting = null;
    window.zodiacsVisit?.remember(visit);
  });
}

export function forgetVisit(): void {
  waiting = null;
  window.zodiacsVisit?.clear();
}

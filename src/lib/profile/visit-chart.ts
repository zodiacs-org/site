import type { SavedChart } from './schema';

export type Visit = { chart: SavedChart; oldStyle?: string; writtenJulianDate?: string };

declare global {
  interface Window {
    /** Set by visit-navigation.js once it has read this page's handoff. */
    zodiacsVisit?: {
      read(): Visit | null;
      clear(): void;
      remember(visit: Visit): void;
      resume(): boolean;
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

/** Only the ordinary Chart navigation may automatically resume a result. */
export function resumeChart(): boolean {
  return window.zodiacsVisit?.resume() ?? false;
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

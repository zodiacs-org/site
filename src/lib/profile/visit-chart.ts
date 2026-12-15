import type { SavedChart } from './schema';

export type Visit = { chart: SavedChart; oldStyle?: string; writtenJulianDate?: string };

declare global {
  interface Window {
    zodiacsVisit?: { read(): Visit | null; clear(): void };
  }
}

export function visitReading(): Visit | null {
  return typeof window === 'undefined' ? null : window.zodiacsVisit?.read() ?? null;
}

export function forgetVisit(): void {
  window.zodiacsVisit?.clear();
}

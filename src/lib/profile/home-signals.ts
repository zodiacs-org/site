/**
 * Two panels lower on /profile/ already know what two of the page's head
 * rows summarize: the year ahead (ProfileDashboard) and the saved readings
 * (LivingChartTimeline). They announce it here and the rows in
 * ProfileIdentity read it, so nothing is worked out or read twice. Nothing
 * here touches storage or leaves the page: the last announcement is kept on
 * the window for an island that hydrates after it was made.
 */
import { useEffect, useState } from 'preact/hooks';

/** The first event of the year ahead for one saved chart; `line` is null when nothing is ahead. */
export interface YearAheadLead {
  chartId: string;
  line: string | null;
}

/** How many readings and notes the Living Chart keeps in this browser. */
export interface SavedReadings {
  count: number;
}

interface Signals {
  yearAhead?: YearAheadLead | null;
  savedReadings?: SavedReadings | null;
}

const EVENT = 'zodiacs:profile-home-signal';

function signals(): Signals {
  const host = window as Window & { __zodiacsProfileHome?: Signals };
  host.__zodiacsProfileHome ??= {};
  return host.__zodiacsProfileHome;
}

function announce<K extends keyof Signals>(key: K, value: Signals[K]): void {
  try {
    signals()[key] = value;
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Without a window there is no row to tell.
  }
}

export function announceYearAheadLead(lead: YearAheadLead | null): void {
  announce('yearAhead', lead);
}

export function announceSavedReadings(readings: SavedReadings | null): void {
  announce('savedReadings', readings);
}

function useSignal<K extends keyof Signals>(key: K): NonNullable<Signals[K]> | null {
  const [value, setValue] = useState<NonNullable<Signals[K]> | null>(null);
  useEffect(() => {
    const sync = () => setValue(signals()[key] ?? null);
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, [key]);
  return value;
}

export function useYearAheadLead(chartId: string | null): YearAheadLead | null {
  const lead = useSignal('yearAhead');
  return lead && chartId && lead.chartId === chartId ? lead : null;
}

export function useSavedReadings(): SavedReadings | null {
  return useSignal('savedReadings');
}

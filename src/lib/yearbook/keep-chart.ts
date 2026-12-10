/**
 * The return from Stripe without typing again (src/islands/Yearbook2027.tsx).
 * Loaded only in a build with PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1, and only
 * when a reader presses "Unlock for myself".
 *
 * Two things, both on this device and neither sent anywhere:
 *
 * - A chart saved in this browser, the site's own saved charts
 *   (src/lib/profile/store.ts), but only when the reader asks for it: the
 *   almanac read from birth details typed here keeps them only if the reader
 *   ticks "Save this chart on this device" before paying. Unticked, as it
 *   starts, nothing typed is stored (the privacy page: the details you type
 *   are not sent to us or stored).
 * - Which saved chart to open on the way back: its id, and nothing else, in
 *   this tab's session storage, read once when the payment is confirmed and
 *   then removed. A chart id is not a birth detail, and the payment page never
 *   sees it.
 */
import type { Chart } from '../engine/types';
import type { SavedChart } from '../profile/schema';
import type { ChartEntry } from '../sharing/chart-entry';

/** This tab's note of the saved chart to open after paying. */
export const RETURN_CHART_KEY = 'zodiacs.almanac-2027.return';
/** How long a save waits for the account's access check before paying goes ahead without it. */
const ACCESS_WAIT_MS = 3_000;
const ID = /^[A-Za-z0-9-]{8,64}$/u;

type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** What the almanac read from typed details: the form's entry, the computed chart and its Gregorian date. Held in memory only. */
export interface TypedReading {
  entry: ChartEntry;
  chart: Chart;
  date: string;
}

/** The saved chart for a typed reading, in the profile's own shape. Pure. */
export function savedChartRecord(reading: TypedReading, now: string, id: string): SavedChart | null {
  const { entry, chart, date } = reading;
  const place = entry.city;
  if (!place) return null;
  const timeKnown = entry.timeKnown && Boolean(entry.time);
  return {
    id,
    name: entry.name.trim().slice(0, 40) || 'My chart',
    createdAt: now,
    updatedAt: now,
    birth: {
      date,
      time: timeKnown ? entry.time : null,
      timeKnown,
      place: { name: place.name, admin1: place.admin1, country: place.country, lat: place.lat, lon: place.lon, tz: place.tz },
    },
    summary: {
      engineVersion: chart.engineVersion,
      utcISO: chart.input.utc.toISOString(),
      houseSystem: chart.houses?.system ?? chart.input.houseSystem,
      bodies: chart.bodies.map((body) => ({ body: body.body, lon: body.lon, retrograde: body.retrograde })),
      angles: chart.angles ? { asc: chart.angles.asc, mc: chart.angles.mc } : null,
      flags: chart.flags,
      // The flags were worked out from the date as the reader wrote it.
      calendarChecked: true,
    },
  };
}

/**
 * Saves a typed reading's chart in this browser, as any "Save this chart"
 * on the site does, and answers its saved id, or null when the browser or
 * the account's access check refuses. Never throws.
 */
export async function keepTypedChart(reading: TypedReading): Promise<string | null> {
  try {
    const record = savedChartRecord(reading, new Date().toISOString(), crypto.randomUUID());
    if (!record) return null;
    const [{ profileAccessAllowed }, store] = await Promise.all([
      import('../account-v2/profile-access-reader'),
      import('../profile/store'),
    ]);
    if (!profileAccessAllowed()) {
      const { ensureProfileWriteAccess } = await import('../account-v2/profile-access-request');
      if (await ensureProfileWriteAccess(ACCESS_WAIT_MS) !== 'allowed') return null;
    }
    const status = store.saveChart(record);
    if (status !== 'saved' && status !== 'updated') return null;
    return store.findMatchingChart(record)?.id ?? null;
  } catch {
    return null;
  }
}

/** This tab's session storage, or null where it cannot be reached. */
export function tabStorage(): SessionStore | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Notes the saved chart to open once the payment is confirmed; false when the tab cannot keep it. */
export function rememberReturnChart(storage: SessionStore | null, id: string): boolean {
  if (!storage || !ID.test(id)) return false;
  try {
    storage.setItem(RETURN_CHART_KEY, id);
    return true;
  } catch {
    return false;
  }
}

/** The saved chart to open on the way back, read once: the note is removed as it is read. */
export function takeReturnChart(storage: SessionStore | null): string | null {
  if (!storage) return null;
  try {
    const id = storage.getItem(RETURN_CHART_KEY);
    storage.removeItem(RETURN_CHART_KEY);
    return id && ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

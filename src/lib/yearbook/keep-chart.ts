/**
 * The return from Stripe without typing again (src/islands/Yearbook2027.tsx).
 * Loaded only in a build with PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1, and only
 * when a reader presses "Unlock for myself" or comes back from paying.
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
 *   this tab's session storage. A chart id is not a birth detail, and the
 *   payment page never sees it. Each "Unlock for myself" replaces the note, or
 *   clears it when there is no chart to note, so one left by an earlier visit
 *   to the payment page never opens another chart. Once the payment is
 *   confirmed the note waits, unread, until this tab may read its saved
 *   charts, and is then read once and removed (openReturnChart).
 */
import type { Chart } from '../engine/types';
import type { ProfileWriteAccess } from '../account-v2/profile-access-request';
import { profileAccessAllowed } from '../account-v2/profile-access-reader';
import type { SavedChart } from '../profile/schema';
import type { ChartEntry } from '../sharing/chart-entry';

/** This tab's note of the saved chart to open after paying. */
export const RETURN_CHART_KEY = 'zodiacs.almanac-2027.return';
/** What the account's access check announces when this tab's access to its saved charts changes (src/lib/account-v2/profile-access-bootstrap.ts). */
export const PROFILE_ACCESS_EVENT = 'zodiacs:profile-access';
/** How long a save waits for the account's access check before paying goes ahead without it. */
const ACCESS_WAIT_MS = 3_000;
const ID = /^[A-Za-z0-9-]{8,64}$/u;

type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type AccessEvents = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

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
    const store = await import('../profile/store');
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

/**
 * Notes the saved chart to open once the payment is confirmed; false when the
 * tab cannot keep it. Any earlier note goes first, so with no chart (a typed
 * chart left unsaved, or one the browser or the account's access check would
 * not save) the way back opens nothing rather than an earlier chart.
 */
export function rememberReturnChart(storage: SessionStore | null, id: string | null): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(RETURN_CHART_KEY);
    if (!id || !ID.test(id)) return false;
    storage.setItem(RETURN_CHART_KEY, id);
    return true;
  } catch {
    return false;
  }
}

/** The saved chart to open on the way back, left in place for later. */
export function peekReturnChart(storage: SessionStore | null): string | null {
  if (!storage) return null;
  try {
    const id = storage.getItem(RETURN_CHART_KEY);
    return id && ID.test(id) ? id : null;
  } catch {
    return null;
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

/** Resolves once the account's access check has decided this tab's access to its saved charts: at once with account sync off or access already granted. */
export async function settledProfileAccess(): Promise<ProfileWriteAccess> {
  const { ensureProfileWriteAccess } = await import('../account-v2/profile-access-request');
  return ensureProfileWriteAccess();
}

/** The way back from paying while it waits for the saved charts. */
export interface ReturnChartWait {
  /** The reader opened or picked a chart of their own: the note goes, nothing opens and nothing is left listening. */
  cancel(): void;
}

/**
 * The way back from paying for yourself: opens the saved chart the payment
 * was made from, once this tab may read its saved charts, unless the reader
 * has opened or picked a chart of their own since coming back.
 *
 * With encrypted account sync on, every page load starts with the saved
 * charts locked (loadProfile answers none) until the account's access check
 * decides, which can be after the payment is confirmed. So the note stays in
 * this tab, unread, while the check is pending. When access is granted, as
 * the check announces with 'zodiacs:profile-access', the note is read once
 * and removed and the chart opens. When the check settles without access, or
 * cannot decide, the note is removed and nothing opens; the chart can still
 * be opened from the chooser. With account sync off, or access already
 * granted, the chart opens at once.
 *
 * The reader's own choice always wins: made before the payment was confirmed
 * (`chose`), or while access is pending (`cancel`), it removes the note and
 * nothing opens over it.
 */
export function openReturnChart({ storage, chose, open, canRead = profileAccessAllowed, events = window, settled = settledProfileAccess }: {
  storage: SessionStore | null;
  /** True once the reader has opened, picked or begun typing a chart of their own since coming back. */
  chose: () => boolean;
  /** Opens the saved chart with this id. */
  open: (id: string) => void;
  /** Whether this tab may read its saved charts now. */
  canRead?: () => boolean;
  /** Where the access check's announcements arrive. */
  events?: AccessEvents;
  /** Resolves once the access check has decided, whatever it decided. */
  settled?: () => Promise<unknown>;
}): ReturnChartWait {
  let waiting = true;
  const take = () => {
    waiting = false;
    events.removeEventListener(PROFILE_ACCESS_EVENT, check);
    return takeReturnChart(storage);
  };
  function check() {
    if (!waiting) return;
    if (chose()) { take(); return; }
    if (!canRead()) return;
    const id = take();
    if (id) open(id);
  }
  if (!peekReturnChart(storage)) take();
  else {
    events.addEventListener(PROFILE_ACCESS_EVENT, check);
    check();
    // Once the check has decided, a note that has not opened is not left behind.
    if (waiting) void settled().catch(() => null).then(() => { check(); if (waiting) take(); });
  }
  return { cancel: () => { if (waiting) take(); } };
}

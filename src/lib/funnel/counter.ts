/**
 * The browser half of the funnel counts (ZOD-428), loaded by countFunnel
 * (./count.ts) only while PUBLIC_FUNNEL_COUNTERS_ENABLED is '1'.
 *
 * - Each word goes only from its own page (FUNNEL_EVENT_PAGES), and at most
 *   once a UTC day from this browser, so a refresh never counts twice.
 * - return_today_d2_d7 goes once: the first time Today opens on the 2nd to the
 *   7th UTC day after the day this browser first saved a chart on the birth
 *   chart page (day 0). A browser that has never saved one there sends none.
 * - The request is a POST of `{"event": word}` and nothing else: no cookie
 *   (credentials 'omit'), no Referer (referrerPolicy 'no-referrer'), no query
 *   string. sendBeacon is not used because it always sends cookies.
 * - This browser keeps, under FUNNEL_MEMORY_KEY, the UTC day, the words sent
 *   that day, the day of the first save and whether the return was counted.
 *   No identifier, and it is never sent. Where it cannot be read or written,
 *   nothing is sent.
 * - Nothing here throws or waits: a refused, failed or offline request is
 *   dropped, never retried, and never changes the page.
 */
import { FUNNEL_COUNT_PATH, FUNNEL_EVENTS, isFunnelEvent, type FunnelEvent } from './events';

export const FUNNEL_MEMORY_KEY = 'zodiacs.funnel.v1';

/** Today counts as a return from the 2nd to the 7th UTC day after the first save, which is day 0. */
export const RETURN_FIRST_DAY = 2;
export const RETURN_LAST_DAY = 7;

/** The one page each word may be sent from: the English birth chart, profile and Today pages. */
export const FUNNEL_EVENT_PAGES: Readonly<Record<FunnelEvent, string>> = Object.freeze({
  chart_started: '/birth-chart/',
  chart_completed: '/birth-chart/',
  chart_saved_local: '/birth-chart/',
  profile_opened_with_save: '/profile/',
  return_today_d2_d7: '/today/',
});

/** What this browser keeps so that a word goes at most once a day, and the return once. Never sent. */
export interface FunnelMemory {
  version: 1;
  /** The UTC day `sent` belongs to. */
  day: string;
  /** The words already sent on that day. */
  sent: FunnelEvent[];
  /** The UTC day this browser first saved a chart on the birth chart page: day 0 of the return window. */
  firstSave: string | null;
  /** True once the return has been counted. */
  returned: boolean;
}

export interface FunnelCounterDeps {
  storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  fetcher: typeof fetch | null;
  /** The page's path, such as '/today/'. */
  path: string;
  now: Date;
}

export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayNumber(day: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return null;
  const value = Date.parse(`${day}T00:00:00.000Z`);
  if (!Number.isFinite(value) || utcDay(new Date(value)) !== day) return null;
  return value / 86_400_000;
}

/** Whole UTC days from `from` to `to`; null when either is not a real day. */
export function daysBetween(from: string, to: string): number | null {
  const start = dayNumber(from);
  const end = dayNumber(to);
  return start === null || end === null ? null : end - start;
}

/** The kept record for `today`; null when storage cannot be read. A record from another day keeps only its save day. */
export function readFunnelMemory(storage: Pick<Storage, 'getItem'>, today: string): FunnelMemory | null {
  let raw: string | null;
  try {
    raw = storage.getItem(FUNNEL_MEMORY_KEY);
  } catch {
    return null;
  }
  let stored: Partial<FunnelMemory> = {};
  try {
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) stored = parsed as Partial<FunnelMemory>;
  } catch {
    // An unreadable record starts again.
  }
  const firstSave = typeof stored.firstSave === 'string' && dayNumber(stored.firstSave) !== null ? stored.firstSave : null;
  const sameDay = stored.version === 1 && stored.day === today && Array.isArray(stored.sent);
  return {
    version: 1,
    day: today,
    sent: sameDay ? FUNNEL_EVENTS.filter((event) => (stored.sent as unknown[]).includes(event)) : [],
    firstSave,
    returned: firstSave !== null && stored.returned === true,
  };
}

/** The request for one count: the word, and nothing that could tell one visitor from another. */
export function funnelRequest(event: FunnelEvent): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    // The default 'cors' mode keeps the real Origin on this same-origin POST,
    // which the server checks; 'same-origin' with 'no-referrer' would send null.
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    redirect: 'error',
    keepalive: true,
  };
}

function browserDeps(): FunnelCounterDeps {
  let storage: Storage | null = null;
  try {
    storage = globalThis.localStorage ?? null;
  } catch {
    storage = null;
  }
  return {
    storage,
    fetcher: typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null,
    path: globalThis.location?.pathname ?? '',
    now: new Date(),
  };
}

/** Sends `event` if this page and this browser's record allow it. True when a request was started. */
export function countFunnelEvent(event: FunnelEvent, deps: FunnelCounterDeps = browserDeps()): boolean {
  if (!isFunnelEvent(event) || deps.path !== FUNNEL_EVENT_PAGES[event] || !deps.storage || !deps.fetcher) return false;
  const today = utcDay(deps.now);
  const memory = readFunnelMemory(deps.storage, today);
  if (!memory) return false;
  const firstSaveToday = event === 'chart_saved_local' && memory.firstSave === null;
  if (firstSaveToday) memory.firstSave = today;
  let send = !memory.sent.includes(event);
  if (event === 'return_today_d2_d7') {
    const elapsed = memory.firstSave === null ? null : daysBetween(memory.firstSave, today);
    send = send && !memory.returned && elapsed !== null && elapsed >= RETURN_FIRST_DAY && elapsed <= RETURN_LAST_DAY;
    if (send) memory.returned = true;
  }
  if (send) memory.sent.push(event);
  // Nothing new to keep: no record is written, so a visit that counts nothing leaves storage as it was.
  if (!send && !firstSaveToday) return false;
  try {
    deps.storage.setItem(FUNNEL_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // Without a record a refresh could count again, so nothing is sent.
    return false;
  }
  if (!send) return false;
  try {
    void deps.fetcher(FUNNEL_COUNT_PATH, funnelRequest(event)).catch(() => undefined);
  } catch {
    // A fetch that throws at once is dropped like one that fails later.
  }
  return true;
}

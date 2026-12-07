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
 * - This browser keeps, under FUNNEL_MEMORY_KEY, the UTC day, the words claimed
 *   that day, the day of the first save and whether the return was attempted.
 *   The record contains no identifier and stays on this device. Where it
 *   cannot be read or written, nothing is sent.
 * - The page never waits: a refused, failed or offline request is
 *   dropped, never retried, and never changes the page.
 */
import { FUNNEL_CONTENT_TYPE, FUNNEL_COUNT_PATH, FUNNEL_EVENTS, isFunnelEvent, type FunnelEvent } from './events';
import { CLAIM_TIMEOUT_MS, updateFunnelRecord, type UpdateFunnelRecord } from './claim-store';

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
  /** The words already claimed on that day. */
  sent: FunnelEvent[];
  /** The UTC day this browser first saved a chart on the birth chart page: day 0 of the return window. */
  firstSave: string | null;
  /** True once the one return request has been claimed, even if delivery fails. */
  returned: boolean;
}

export interface FunnelCounterDeps {
  update: UpdateFunnelRecord;
  fetcher: typeof fetch | null;
  /** The page's path, such as '/today/'. */
  path: string;
  now: () => Date;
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

/** Discard an invalid record or a previous day's event set. */
export function readFunnelMemory(raw: string | null, today: string): FunnelMemory {
  let stored: Partial<FunnelMemory> = {};
  try {
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) stored = parsed as Partial<FunnelMemory>;
  } catch {
    // An unreadable record starts again.
  }
  const firstSave = typeof stored.firstSave === 'string' && dayNumber(stored.firstSave) !== null ? stored.firstSave : null;
  const storedDay = stored.version === 1 && typeof stored.day === 'string' && dayNumber(stored.day) !== null ? stored.day : null;
  const day = storedDay && storedDay > today ? storedDay : today;
  const sent = storedDay === day && Array.isArray(stored.sent) ? stored.sent : [];
  return {
    version: 1,
    day,
    sent: FUNNEL_EVENTS.filter((event) => sent.includes(event)),
    firstSave,
    returned: firstSave !== null && stored.returned === true,
  };
}

/** The request for one count: the word, and nothing that could tell one visitor from another. */
export function funnelRequest(event: FunnelEvent): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': FUNNEL_CONTENT_TYPE },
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
  return {
    update: updateFunnelRecord,
    fetcher: typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null,
    path: globalThis.location?.pathname ?? '',
    now: () => new Date(),
  };
}

/** Commit the marker before starting the request, so a failed delivery is never retried. */
export async function countFunnelEvent(event: FunnelEvent, deps?: FunnelCounterDeps, occurredAt?: Date): Promise<boolean> {
  try {
    const { update, fetcher, path, now } = deps ?? browserDeps();
    if (!isFunnelEvent(event) || path !== FUNNEL_EVENT_PAGES[event] || !fetcher) return false;
    const today = utcDay(occurredAt ?? now());
    const deadline = performance.now() + CLAIM_TIMEOUT_MS;
    const claimed = await update((previous, legacy) => {
      if (utcDay(now()) !== today) return null;
      const memory = readFunnelMemory(previous, today);
      if (legacy !== null) {
        const old = readFunnelMemory(legacy, today);
        if (old.day > today) return null;
        memory.sent = FUNNEL_EVENTS.filter((word) => memory.sent.includes(word) || old.sent.includes(word));
        if (old.firstSave && (!memory.firstSave || old.firstSave < memory.firstSave)) memory.firstSave = old.firstSave;
        memory.returned ||= old.returned;
      }
      if (memory.day > today || memory.sent.includes(event)) return null;
      if (event === 'return_today_d2_d7') {
        const elapsed = memory.firstSave === null ? null : daysBetween(memory.firstSave, today);
        if (memory.returned || elapsed === null || elapsed < RETURN_FIRST_DAY || elapsed > RETURN_LAST_DAY) return null;
        memory.returned = true;
      }
      if (event === 'chart_saved_local') memory.firstSave ??= today;
      memory.sent.push(event);
      return JSON.stringify(memory);
    }, deadline);
    if (!claimed || utcDay(now()) !== today || performance.now() >= deadline) return false;
    void fetcher(FUNNEL_COUNT_PATH, funnelRequest(event)).catch(() => undefined);
    return true;
  } catch {
    // Storage can be denied and fetch can throw synchronously.
    return false;
  }
}

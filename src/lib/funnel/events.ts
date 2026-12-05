/**
 * The five anonymous funnel counts (ZOD-428), in the order a visitor meets
 * them. A page sends one of these words and nothing else (./counter.ts), the
 * server adds one to that word's total for the UTC day (./count-api.ts), and
 * the database refuses any other word (migration
 * 20261204090000_funnel_counts_daily). Both halves read this one list.
 */
export const FUNNEL_EVENTS = Object.freeze([
  'chart_started',
  'chart_completed',
  'chart_saved_local',
  'profile_opened_with_save',
  'return_today_d2_d7',
] as const);

export type FunnelEvent = typeof FUNNEL_EVENTS[number];

/** Where a page sends a count. vercel.json rewrites it to api/compatibility.ts, so no function is added. */
export const FUNNEL_COUNT_PATH = '/api/funnel/count';
/** Only clients using transactional claims may increment totals on this route. */
export const FUNNEL_CONTENT_TYPE = 'application/json; version=2';

/**
 * Off unless exactly '1'. The pages read it at build time (with it off they
 * load and send nothing) and the server at run time (with it off it answers
 * 404 and reads nothing).
 */
export const FUNNEL_COUNTERS_SWITCH = 'PUBLIC_FUNNEL_COUNTERS_ENABLED';

export function isFunnelEvent(value: unknown): value is FunnelEvent {
  return typeof value === 'string' && (FUNNEL_EVENTS as readonly string[]).includes(value);
}

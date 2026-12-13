/**
 * Counts one funnel step (ZOD-428) from a page. Only while
 * PUBLIC_FUNNEL_COUNTERS_ENABLED is '1' at build time does this load the
 * counter (./counter.ts), as its own script outside the page's first load.
 * With the switch off the build reduces this to nothing, so the page loads
 * and sends nothing. It never throws and never waits.
 */
import type { FunnelEvent } from './events';

export function countFunnel(event: FunnelEvent): void {
  if (import.meta.env.PUBLIC_FUNNEL_COUNTERS_ENABLED !== '1') return;
  const occurredAt = new Date();
  void import('./counter').then(({ countFunnelEvent }) => countFunnelEvent(event, undefined, occurredAt)).catch(() => {});
}

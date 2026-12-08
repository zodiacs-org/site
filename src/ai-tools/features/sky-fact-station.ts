/**
 * The planet's next station after a moment, for a retrograde check's "when it next turns" line (./sky-fact.ts):
 * the compute API's station search over the engine's speeds (stationCrossings in src/lib/compute-api/endpoints.ts),
 * the one check_sky_fact, get_upcoming_events and retrogrades for you already use. The search runs in widening
 * windows, so Mercury, whose stations come within four months of each other, is found in the first and cheapest,
 * and Mars and Venus, whose turns can be two years apart, in the last; it stops at the engine's last instant and
 * returns null past it rather than reaching outside the reference span. Server only: the card never loads it.
 */
import { STATION_BODIES } from '../../lib/compute-api/constants';
import { SampleBudget, positionsMemo, rowOf, stationCrossings } from '../../lib/compute-api/endpoints';
import type { BodyName } from '../../lib/engine/types';
import type { SkyFactStation } from './sky-fact';

const DAY = 86_400_000;
/** Each window's end, in days after the moment: Mercury turns within 120 days, the outer planets within 420, Venus and Mars within 820. */
const WINDOW_ENDS_DAYS = [120, 420, 820] as const;
/** The last instant the engine reads (dates run from 1800 to 2199). */
const LAST_INSTANT = Date.UTC(2199, 11, 31, 23, 59, 59);

/** The next station of a planet after `after`, with its type and the sign it turns in, or null for a body that never turns or when none is found inside the engine's span. */
export function nextStation(body: string, after: Date): SkyFactStation | null {
  if (!(STATION_BODIES as readonly string[]).includes(body)) return null;
  const rowsAt = positionsMemo();
  const budget = new SampleBudget('events.samples');
  let from = after;
  for (const days of WINDOW_ENDS_DAYS) {
    const to = new Date(Math.min(after.getTime() + days * DAY, LAST_INSTANT));
    if (to.getTime() <= from.getTime()) return null;
    const crossing = stationCrossings(body as BodyName, from, to, budget, rowsAt).find((candidate) => candidate.at.getTime() > after.getTime());
    if (crossing) return { at: crossing.at, type: crossing.retrograde ? 'retrograde' : 'direct', sign: rowOf(rowsAt(crossing.at), body as BodyName).sign };
    if (to.getTime() >= LAST_INSTANT) return null;
    from = to;
  }
  return null;
}

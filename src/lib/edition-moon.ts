import type { Daily } from './daily';
import { moonPhaseNameFromAngle } from './engine/lite';

/**
 * From this edition date (UTC) on, the daily edition names the Moon's phase by the rule the rest
 * of the site uses (moonPhaseNameFromAngle): "Full Moon" only while more than 97% of it is lit,
 * about a day and a half either side of the exact moment. The engine's own name, which daily.json
 * keeps, calls it full up to two days early, so on 22 December 2026 the front page said "Full
 * Moon" beside "Full moon · Dec 24". Earlier editions keep the name they were published with.
 */
export const EDITION_MOON_NAME_FROM = '2027-01-01';

export function editionMoonPhase(daily: Pick<Daily, 'date' | 'bodies' | 'moon'>): string {
  if (daily.date < EDITION_MOON_NAME_FROM) return daily.moon.phase;
  const lon = (name: string) => daily.bodies.find((body) => body.body === name)?.lon;
  const moon = lon('Moon');
  const sun = lon('Sun');
  if (moon === undefined || sun === undefined) return daily.moon.phase;
  return moonPhaseNameFromAngle((moon - sun + 360) % 360);
}

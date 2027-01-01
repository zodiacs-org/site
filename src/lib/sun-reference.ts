import type { Chart } from './engine/types';
import { settledSignIndex } from './profile/settled-signs';

/**
 * True when a chart with no birth time has its Sun within a day's motion of a
 * sign boundary, so the hour could change the Sun sign. Mid-sign it cannot,
 * and the result says nothing to make a reader doubt their Sun sign.
 */
export function sunNearSignChange(chart: Pick<Chart, 'bodies' | 'input'>): boolean {
  if (chart.input.timeKnown) return false;
  const sun = chart.bodies.find((body) => body.body === 'Sun');
  return !sun || settledSignIndex('Sun', sun.lon, false) === null;
}

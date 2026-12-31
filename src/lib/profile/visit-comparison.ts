import type { ShareChartInput } from '../share';
import type { Visit } from './visit-chart';

// Keep comparison code out of the shared visit reader loaded by Today.
/** Use the choice made in the chart. An old visit without it cannot
 * specify which of two identical wall times to compare. */
export function visitComparisonInput(visit: Visit): ShareChartInput | null {
  const { birth, summary } = visit.chart;
  const place = birth.place;
  if (!place || (birth.timeKnown && summary.flags.includes('dst-fold') && !visit.fold)) return null;
  return {
    date: birth.date, time: birth.timeKnown ? birth.time : null, timeKnown: birth.timeKnown,
    ...(birth.timeKnown && visit.fold ? { fold: visit.fold } : {}),
    lat: place.lat, lon: place.lon, tz: place.tz, place: place.name || undefined,
    houseSystem: summary.houseSystem,
  };
}

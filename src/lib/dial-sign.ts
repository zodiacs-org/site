import { chartPlacements } from '../components/PlacementList';
import { profileAccessAllowed } from './account-v2/profile-access-reader';
import { explicitSelfChart, loadProfile } from './profile/read-store';
import { loadVisit, visitReading } from './profile/visit-chart';

/**
 * The Sun sign in the chart this device keeps for its reader: '' where there is
 * none, null while their account has not yet said whether it may be read. The
 * phone dial on /horoscopes/ fetches this file only where something is kept.
 */
export async function chartSign(): Promise<string | null> {
  await loadVisit();
  const chart = visitReading()?.chart ?? explicitSelfChart(loadProfile().charts);
  const sun = chart && chartPlacements(chart).find((place) => place.label === 'Sun');
  return sun?.slug ?? (profileAccessAllowed() ? '' : null);
}

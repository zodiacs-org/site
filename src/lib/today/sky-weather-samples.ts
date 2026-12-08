import { bodyLongitude, computeBodies } from '../engine/full';
import { refineLongitudeExtremum } from '../engine/transit-scan-core';
import type { BodyName } from '../engine/types';
import type { SkyWeatherSamples } from './sky-weather';

const DAY_MS = 86_400_000;

/** Build-time samples for Peak classification on each half-open UTC day. */
export function skyWeatherSamples(editionDate: string, dayCount: number, bodies: ReadonlySet<string>): SkyWeatherSamples {
  const midnights: SkyWeatherSamples['midnights'] = {};
  const stations: SkyWeatherSamples['stations'] = {};
  const previousRetrograde = new Map<BodyName, boolean>();
  const start = Date.parse(`${editionDate}T00:00:00.000Z`);
  for (let offset = 0; offset <= dayCount; offset++) {
    const end = start + offset * DAY_MS;
    const midnight = new Date(end);
    const byBody: Record<string, number> = {};
    midnights[midnight.toISOString().slice(0, 10)] = byBody;
    for (const { body, lon, retrograde } of computeBodies(midnight)) {
      if (body === 'Moon' || !bodies.has(body)) continue;
      byBody[body] = lon;
      // Planetary stations are more than a day apart. Opposite directions at
      // consecutive midnights bracket the day's single maximum or minimum.
      const wasRetrograde = previousRetrograde.get(body);
      previousRetrograde.set(body, retrograde);
      if (wasRetrograde === undefined || retrograde === wasRetrograde) continue;

      const opening = end - DAY_MS;
      const station = refineLongitudeExtremum({ bodyLongitude }, body, opening, end, retrograde);
      const at = station.getTime();
      if (at <= opening || at >= end) continue;
      const dayStations = stations[station.toISOString().slice(0, 10)] ??= {};
      dayStations[body] = { at, lon: bodyLongitude(body, station) };
    }
  }
  return { midnights, stations };
}

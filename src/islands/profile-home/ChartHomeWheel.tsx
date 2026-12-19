/**
 * The wheel at the head of /profile/ once a chart is marked as yours, drawn
 * by the site's own Wheel from the saved chart's positions. Loaded only in
 * that state, so the other two never fetch the wheel.
 *
 * It draws what the saved chart settles and nothing more: with a birth time,
 * every saved body, the angles, the whole sign houses when the chart uses
 * them, and the major aspects between the bodies; without one, no angles or
 * houses and no Moon, whose sign the date alone does not settle. Nothing is
 * computed beyond arithmetic over the saved longitudes.
 */
import Wheel from '../../lib/wheel/Wheel';
import { ASPECT_BODIES, matchAspect } from '../../lib/engine/aspects';
import { wholeSignCusps } from '../../lib/engine/houses';
import type { SavedChart } from '../../lib/profile/schema';

export interface ChartHomeWheelInput {
  bodies: { body: string; lon: number; retrograde?: boolean }[];
  asc: number | null;
  mc: number | null;
  cusps: number[] | null;
  aspects: { a: string; b: string; type: string }[];
}

export function chartHomeWheelInput(chart: SavedChart): ChartHomeWheelInput {
  const timeKnown = chart.birth.timeKnown === true;
  const bodies = chart.summary.bodies
    .filter((row) => Number.isFinite(row.lon) && row.body !== 'South Node' && (timeKnown || row.body !== 'Moon'))
    .map(({ body, lon, retrograde }) => ({ body, lon, retrograde }));
  const angles = timeKnown && chart.summary.angles
    && Number.isFinite(chart.summary.angles.asc) && Number.isFinite(chart.summary.angles.mc)
    ? chart.summary.angles
    : null;
  const aspectBodies = bodies.filter((row) => (ASPECT_BODIES as ReadonlySet<string>).has(row.body));
  const aspects: ChartHomeWheelInput['aspects'] = [];
  for (let i = 0; i < aspectBodies.length; i += 1) {
    for (let j = i + 1; j < aspectBodies.length; j += 1) {
      const a = aspectBodies[i]!;
      const b = aspectBodies[j]!;
      const match = matchAspect(a.body, a.lon, b.body, b.lon);
      if (match && match.orb < 6) aspects.push({ a: a.body, b: b.body, type: match.def.type });
    }
  }
  return {
    bodies,
    asc: angles?.asc ?? null,
    mc: angles?.mc ?? null,
    cusps: angles && chart.summary.houseSystem === 'whole' ? wholeSignCusps(angles.asc) : null,
    aspects,
  };
}

export default function ChartHomeWheel({ chart }: { chart: SavedChart }) {
  const input = chartHomeWheelInput(chart);
  return (
    <Wheel
      bodies={input.bodies}
      asc={input.asc}
      mc={input.mc}
      cusps={input.cusps}
      aspects={input.aspects}
      ariaLabel="Your birth chart wheel"
    />
  );
}

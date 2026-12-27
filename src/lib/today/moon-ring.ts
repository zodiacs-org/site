/**
 * The ring round Today's Moon (src/components/MoonRing.astro): the twelve
 * signs as the chart wheels draw them, with the one the Moon is in lit. For a
 * reader with a chart of their own the ring turns so that their rising sign
 * stands at the left, as on their chart, and the chart's symbols stand inside
 * it. A sign's place then says which part of life the Moon is passing through.
 *
 * The ring is drawn 200 units across with its centre at 0,0 and 0° Aries at
 * the left. Longitude runs against the clock.
 */
import { PLANET_GLYPH } from '../glyphs/paths';

export const RING = { rim: 98, inner: 78, disc: 88, symbols: 69, moon: 60 } as const;

export const signIndex = (lon: number) => Math.floor((((lon % 360) + 360) % 360) / 30);
/** The place, first to twelfth, a sign holds when places are counted by whole signs from the rising sign. */
export const placeOf = (sign: number, rising: number) => ((sign - rising + 12) % 12) + 1;

const f = (value: number) => Number(value.toFixed(2));
export const ringPoint = (lon: number, radius: number): [number, number] => {
  const turn = lon * Math.PI / 180;
  return [f(-radius * Math.cos(turn)), f(radius * Math.sin(turn))];
};

/** One sign's slice of the ring, and the line along its rim. */
export function ringSlice(sign: number, gap = 1.1) {
  const [from, to] = [30 * sign + gap, 30 * sign + 30 - gap];
  const at = (lon: number, radius: number) => ringPoint(lon, radius).join(' ');
  const rim = `M${at(from, RING.rim)}A${RING.rim} ${RING.rim} 0 0 0 ${at(to, RING.rim)}`;
  return { rim, slice: `${rim}L${at(to, RING.inner)}A${RING.inner} ${RING.inner} 0 0 1 ${at(from, RING.inner)}Z` };
}

/** The Moon's longitudes, day by day, counted on past 360 so that the light always moves forward. */
export function unwound(lons: readonly number[]): number[] {
  let turns = 0;
  return lons.map((lon, index) => {
    if (index && lon < lons[index - 1]) turns += 360;
    return Number((lon + turns).toFixed(1));
  });
}

/** Longitudes eased apart along the ring, so that no symbol covers another. In the order given. */
export function easedApart(lons: readonly number[], room = 10.5): number[] {
  const turn = (value: number) => ((value % 360) + 360) % 360;
  const sorted = lons.map((lon, index) => ({ index, lon: turn(lon) })).sort((a, b) => a.lon - b.lon);
  // The circle is opened at its widest gap, so no crowd is cut in two.
  const gaps = sorted.map(({ lon }, index) => turn(lon - sorted.at(index - 1)!.lon));
  const cut = Math.max(0, gaps.indexOf(Math.max(...gaps)));
  const row = [...sorted.slice(cut), ...sorted.slice(0, cut)];
  const at = row.map(({ lon }) => turn(lon - row[0].lon));
  for (let pass = 0, moved = true; moved && pass < 240; pass += 1) {
    moved = false;
    for (let index = 1; index < at.length; index += 1) {
      const short = room - (at[index] - at[index - 1]);
      if (short < 0.01) continue;
      at[index - 1] -= short / 2;
      at[index] += short / 2;
      moved = true;
    }
  }
  const out: number[] = [];
  row.forEach(({ index }, place) => { out[index] = turn(at[place] + row[0].lon); });
  return out;
}

/** The chart's own symbols, inside the ring, as markup for its group. They stand upright however the ring has turned. */
export function chartMarks(points: readonly { body: string; lon: number }[]): string {
  const drawn = points.filter(({ body, lon }) => PLANET_GLYPH[body] && !body.endsWith(' Node') && Number.isFinite(lon));
  const places = easedApart(drawn.map(({ lon }) => lon));
  return drawn.map(({ body }, index) => {
    const [x, y] = ringPoint(places[index], RING.symbols);
    return `<g transform="translate(${x} ${y})"><g class="moon-ring__up"><g transform="scale(.42) translate(-12 -12)">${PLANET_GLYPH[body]}</g></g></g>`;
  }).join('');
}

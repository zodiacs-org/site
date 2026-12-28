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
    // Cut off, not rounded, as the site prints degrees: 8.996° is still 8°.
    return Math.floor((lon + turns) * 100 + 1e-6) / 100;
  });
}

interface Mark { lon: number; radius: number; scale: number }

/**
 * Where the chart's symbols stand: as near their own degree as leaves none
 * covering another, and never out of their own sign, because the ring says
 * which sign and which place a symbol is in. A crowded sign holds them in two
 * rows, and smaller. In the order given.
 */
export function placedMarks(lons: readonly number[]): Mark[] {
  const out: Mark[] = [];
  for (let sign = 0; sign < 12; sign += 1) {
    const inside = lons.map((lon, index) => ({ index, lon: (((lon % 360) + 360) % 360) - 30 * sign }))
      .filter(({ lon }) => lon >= 0 && lon < 30).sort((a, b) => a.lon - b.lon);
    const rows = inside.length > 3 ? 2 : 1;
    const room = Math.min(8.8, 30 / Math.ceil(inside.length / rows));
    for (let row = 0; row < rows; row += 1) {
      const line = inside.filter((_, index) => index % rows === row);
      // Forward from the start of the sign, then back from its end.
      const at: number[] = [];
      line.forEach(({ lon }, index) => at.push(Math.max(lon, index ? at[index - 1] + room : room / 2)));
      for (let index = at.length - 1, end = 30 - room / 2; index >= 0; index -= 1, end -= room) at[index] = Math.min(at[index], end);
      line.forEach(({ index }, place) => {
        out[index] = { lon: 30 * sign + at[place], radius: rows > 1 ? [73.4, 65][row] : RING.symbols, scale: (room / 8.8) * (rows > 1 ? 0.88 : 1) };
      });
    }
  }
  return out;
}

/** The Moon covers under 15.5 degrees a day, so without a birth time a reading taken at noon can be off by half of that. */
const MOON_HALF_DAY = 7.75;

/** The chart's own symbols, inside the ring, as markup for its group. They stand upright however the ring has turned. */
export function chartMarks(points: readonly { body: string; lon: number }[], timeKnown = true): string {
  const drawn = points.filter(({ body, lon }) => PLANET_GLYPH[body] && !body.endsWith(' Node') && Number.isFinite(lon)
    // A Moon that may have been in the next sign that day has no place in the ring.
    && (timeKnown || body !== 'Moon' || signIndex(lon - MOON_HALF_DAY) === signIndex(lon + MOON_HALF_DAY)));
  const places = placedMarks(drawn.map(({ lon }) => lon));
  return drawn.map(({ body }, index) => {
    const { lon, radius, scale } = places[index];
    const [x, y] = ringPoint(lon, radius);
    return `<g transform="translate(${x} ${y})"><g class="moon-ring__up"><g transform="scale(${f(0.42 * scale)}) translate(-12 -12)">${PLANET_GLYPH[body]}</g></g></g>`;
  }).join('');
}

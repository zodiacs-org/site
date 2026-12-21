/**
 * Where to draw the planets of a still wheel so that no marker covers another:
 * every two at least `apart` degrees from each other, in the order they stand
 * in the sky, and each as close to its true place as that allows.
 *
 * Only pages built on the server use it, so none of it is in a page's scripts;
 * they hand the result to the wheel (`drawAt` in Wheel.tsx).
 */
export function spreadApart(bodies: readonly { body: string; lon: number }[], apart: number): Map<string, number> {
  const turn = (degrees: number) => ((degrees % 360) + 360) % 360;
  // Once and for all: a second rounding of the same number could turn "no way at all" into a whole turn.
  const sorted = bodies.map(({ body, lon }) => ({ body, lon: turn(lon) })).sort((a, b) => a.lon - b.lon);
  if (sorted.length < 2) return new Map(sorted.map(({ body, lon }) => [body, lon]));
  // The ring is cut open where it is emptiest, so that no crowd is cut in two.
  const gaps = sorted.map(({ lon }, index) => turn(lon - sorted.at(index - 1)!.lon));
  const cut = gaps.indexOf(Math.max(...gaps));
  const row = [...sorted.slice(cut), ...sorted.slice(0, cut)];
  const start = row[0].lon;
  // Neighbours that stand too close join a group, which spreads evenly about the middle of its members.
  const groups: { from: number; places: number[] }[] = [];
  row.forEach(({ lon }, index) => {
    // A place with the room its neighbours need taken out: in this measure a group stands on one spot.
    let group = { from: index, places: [turn(lon - start) - index * apart] };
    const middle = ({ places }: { places: number[] }) => places.reduce((sum, place) => sum + place, 0) / places.length;
    while (groups.length > 0 && middle(groups.at(-1)!) > middle(group)) {
      const before = groups.pop()!;
      group = { from: before.from, places: [...before.places, ...group.places] };
    }
    groups.push(group);
  });
  return new Map(groups.flatMap(({ from, places }) => {
    const middle = places.reduce((sum, place) => sum + place, 0) / places.length;
    return places.map((_, offset) => [row[from + offset].body, turn(start + middle + (from + offset) * apart)] as [string, number]);
  }));
}

/**
 * Picking a wording a page has not used yet (ZOD-447). Each writer keeps a set
 * of what one page has said; a wording is keyed by its template (a prefix and
 * its index), not by the finished sentence, so the same frame with another
 * house still counts as said. Without a set, the seeded variant is used.
 */

/** The first variant from `seed` whose key is not on the page yet; '' when every one is. */
export function freshVariant(lines: readonly string[], keyPrefix: string, seed: number, used?: Set<string>): string {
  const n = lines.length;
  if (!n) return '';
  const start = ((seed % n) + n) % n;
  if (!used) return lines[start];
  for (let k = 0; k < n; k += 1) {
    const index = (start + k) % n;
    const key = `${keyPrefix}:${index}`;
    if (!used.has(key)) {
      used.add(key);
      return lines[index];
    }
  }
  return '';
}

/**
 * What an exact aspect means: a frame naming the houses, then a tone for the
 * aspect's type, each chosen apart so two aspects of one month repeat neither.
 * The dated fact before it always stays; when the page has used every frame
 * and every tone, the meaning is left out.
 */
export function aspectMeaning(
  frames: readonly string[],
  tones: readonly string[],
  type: string,
  twoHouses: boolean,
  seed: number,
  used?: Set<string>,
): string {
  return [
    freshVariant(frames, `aspect-frame:${twoHouses ? 'two' : 'one'}`, seed, used),
    freshVariant(tones, `aspect-tone:${type}`, seed, used),
  ].filter(Boolean).join(' ');
}

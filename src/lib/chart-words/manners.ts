/**
 * How each sign does things, in one word, and the one-line portrait built
 * from them. Kept apart from copy.ts so the birth chart's first screen can say
 * the portrait without fetching the reader's cards (ChartReveal.tsx). copy.ts
 * re-exports both, and the cards read the same words.
 *
 * English only, like the reader.
 */

/** How each sign does it, in zodiac order. */
export const MANNERS = [
  'bold', 'steady', 'curious', 'tender', 'warm', 'precise',
  'fair', 'intense', 'free', 'serious', 'original', 'dreamy',
] as const;

/** The same twelve as things a person has: "that same Leo warmth". */
export const MANNER_NOUNS = [
  'boldness', 'steadiness', 'curiosity', 'tenderness', 'warmth', 'precision',
  'fairness', 'intensity', 'freedom', 'seriousness', 'originality', 'dreaminess',
] as const;

const article = (word: string) => (/^[aeiou]/u.test(word) ? 'an' : 'a');
const part = (names: readonly string[], sign: number) => `${article(MANNERS[sign])} ${MANNERS[sign]} ${names[sign]}`;
const opening = (names: readonly string[], sign: number) => {
  const text = part(names, sign);
  return `${text[0].toUpperCase()}${text.slice(1)}`;
};

/**
 * "A fair Libra with a bold Aries heart and a serious Capricorn front."
 * A sign that comes back is said once, so no line repeats itself.
 */
export function signature(names: readonly string[], sun: number, moon: number, rising: number): string {
  const first = opening(names, sun);
  if (sun === moon && moon === rising) return `${first} through and through: at heart and up front.`;
  if (sun === moon) return `${first}, heart included, with ${part(names, rising)} front.`;
  if (sun === rising) return `${first} inside and out, with ${part(names, moon)} heart.`;
  if (moon === rising) return `${first} with ${part(names, moon)} heart, and that same ${names[moon]} ${MANNER_NOUNS[moon]} up front.`;
  return `${first} with ${part(names, moon)} heart and ${part(names, rising)} front.`;
}

/**
 * The portrait of a chart with no birth time: the Sun, and the Moon when it
 * stayed in one sign all day, and what a birth time would add. `sun` is null
 * when the Sun itself changed sign that day.
 */
export function untimedPortrait(
  names: readonly string[],
  sun: number | null,
  moon: number | null,
  subject: 'self' | 'other' = 'self',
): string | null {
  const their = subject === 'other' ? 'their' : 'your';
  if (sun === null) return null;
  const first = opening(names, sun);
  if (moon === null) return `${first} at the core. Add a birth time to settle ${their} Moon and Rising.`;
  if (moon === sun) return `${first}, heart included. Add a birth time for ${their} Rising sign.`;
  return `${first} with ${part(names, moon)} heart. Add a birth time for ${their} Rising sign.`;
}

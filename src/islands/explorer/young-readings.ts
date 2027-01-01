/**
 * The chart readings for a birth date less than 18 years ago
 * (birth-date-policy.ts). Nothing in such a chart is read as romance,
 * attraction or a career, as the chart reader's cards (chart-words/copy.ts)
 * and the tour's own sentences (tour/personal.ts) already read it. The natal
 * readings are the AI tools' words too, so they stay as they are, and a young
 * chart's differences are laid over them here, in the chunk of readings and
 * controls that already carries them. English only, like those readings.
 */
import type { BodyName } from '../../lib/engine/types';
import { NATAL_HOUSE_THEME, natalAspectLine, planetInHouseLine } from '../../lib/natal';
import { placementContext, type PlacementContext } from '../../lib/natal-context';

/** The four houses that say something else under 18: no romance or children, partners, intimacy or career. */
export const YOUNG_HOUSE_THEME: Readonly<Record<number, string>> = {
  5: 'pleasure, play, and what you make for its own sake',
  7: 'friendship, the people you meet as equals',
  8: 'shared resources, trust, and what gets merged',
  10: 'school, goals, and what you want to be known for',
};
const NTH: Readonly<Record<number, string>> = { 5: 'fifth', 7: 'seventh', 8: 'eighth', 10: 'tenth' };

/** Venus under 18: affection and taste, never attraction. */
export const YOUNG_VENUS_WHAT = 'Venus represents affection, taste, pleasure, and how you create harmony with other people.';

/** Venus fused to Mars is read as wanting and pursuing; under 18 it is what you enjoy and what you go after. */
const YOUNG_VENUS_MARS = 'Your Venus is fused to your Mars. What you enjoy and what you go after move together, so your taste gives your drive a direction.';

/** What a house covers, in a young chart's words where they differ. */
export function houseTheme(house: number, young = false): string | undefined {
  return (young ? YOUNG_HOUSE_THEME[house] : undefined) ?? NATAL_HOUSE_THEME[house];
}

/** A planet in a house, in one sentence (natal.ts). */
export function houseLine(body: string, house: number, young = false): string {
  const line = planetInHouseLine(body, house);
  const theme = young ? YOUNG_HOUSE_THEME[house] : undefined;
  if (!theme) return line;
  const adult = NATAL_HOUSE_THEME[house];
  // A hand-written line (the seventh house's Mars, the tenth's Neptune) speaks
  // of partners or a career in words of its own, so a young chart gets the plain one.
  return line.includes(adult) ? line.replace(adult, theme) : `Your ${body} is in the ${NTH[house]} house: ${theme}.`;
}

/** An aspect between two planets, in one sentence (natal.ts). */
export function aspectLine(a: string, type: string, b: string, young = false): string {
  if (young && type === 'conjunction' && [a, b].sort().join() === 'Mars,Venus') return YOUNG_VENUS_MARS;
  const line = natalAspectLine(a, type, b);
  return young ? line.replace('way of loving', 'way of caring') : line;
}

/** A placement's What, How, Where and Why (natal-context.ts). */
export function placementFor(body: BodyName, sign: string, house: number | null, speed?: number, young = false): PlacementContext {
  const context = placementContext(body, sign, house, speed);
  if (!young) return context;
  const theme = house == null ? undefined : YOUNG_HOUSE_THEME[house];
  return {
    ...context,
    what: body === 'Venus' ? YOUNG_VENUS_WHAT : context.what,
    where: theme ? context.where.replace(NATAL_HOUSE_THEME[house!], theme) : context.where,
  };
}

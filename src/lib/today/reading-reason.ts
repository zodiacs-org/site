import { HOUSE_THEME, ORDINAL, solarHouse, type DailyBody } from '../daily';
import { formatLongitude, signBySlug, SIGN_SLUGS } from '../signs';

/** A Sun-sign card has a starting sign, never a measured natal degree. */
export function readingReason(slug: string, planet: {body: string; sign?: string} | undefined, bodies: DailyBody[]) {
  if (!planet?.sign || !SIGN_SLUGS.includes(planet.sign) || !SIGN_SLUGS.includes(slug)) return null;
  const start = signBySlug(slug);
  const end = signBySlug(planet.sign);
  const number = solarHouse(end.slug, start.slug);
  const body = ['Sun', 'Moon'].includes(planet.body) ? 'the ' + planet.body : planet.body;
  const place = number === 1 ? 'Same sign' : number === 7 ? 'Opposite signs' : ORDINAL[number] + ' sign';
  const plain = number === 7 ? `${end.name} sits opposite ${start.name}.`
    : number === 1 ? `This reading starts with ${start.name}, the same sign as ${body}.`
    : `Counting from ${start.name}, ${end.name} comes ${ORDINAL[number]}.`;
  const position = bodies.find(p => p.body === planet.body && p.sign === end.slug && Number.isFinite(p.lon));
  return {
    end, place,
    reason: `${plain} That puts ${body} in the part of the wheel about ${HOUSE_THEME[number]}.`,
    exact: position ? `${planet.body} at ${formatLongitude(position.lon)}. With ${start.name} first, ${end.name} is the ${ORDINAL[number]} house.` : null,
  };
}

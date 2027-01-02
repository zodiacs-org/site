import { describe, expect, it } from 'vitest';
import type { BodyName } from '../../lib/engine/types';
import { NATAL_HOUSE_THEME, natalAspectLine, planetInHouseLine } from '../../lib/natal';
import { placementContext } from '../../lib/natal-context';
import { SIGNS } from '../../lib/signs';
import { YOUNG_HOUSE_THEME, YOUNG_VENUS_WHAT, aspectLine, houseLine, houseTheme, placementFor } from './young-readings';

/*
 * A chart whose birth date is less than 18 years ago is read with nothing
 * framed as romance, attraction or a career (AGENTS.md, birth-date-policy.ts):
 * the chart inspector, the reading path and the tour's first reading all take
 * their house, placement and aspect sentences from here.
 */
const ROMANCE = /love|loving|attract|romance|romant|relationship|partner|couple|fall for|kiss|marr|intima|sexual|children/iu;
const CAREER = /career|\bjob\b|reputation/iu;
const BODIES: BodyName[] = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'North Node', 'South Node'];
const PLANETS = BODIES.slice(0, 10);
const TYPES = ['conjunction', 'sextile', 'square', 'trine', 'opposition'];
const HOUSES = Array.from({ length: 12 }, (_, index) => index + 1);
const pairs = PLANETS.flatMap((a) => PLANETS.filter((b) => b !== a).flatMap((b) => TYPES.map((type) => [a, type, b] as const)));

describe('young readings', () => {
  it('read no house, placement or aspect as romance, attraction or a career under 18', () => {
    for (const house of HOUSES) {
      expect(houseTheme(house, true), `house ${house}`).not.toMatch(ROMANCE);
      expect(houseTheme(house, true), `house ${house}`).not.toMatch(CAREER);
      for (const body of BODIES) {
        const line = houseLine(body, house, true);
        expect(line, `${body} in ${house}`).not.toMatch(ROMANCE);
        expect(line, `${body} in ${house}`).not.toMatch(CAREER);
        for (const sign of SIGNS) {
          const { what, where, synthesis } = placementFor(body, sign.slug, house, 1, true);
          expect(`${what} ${where} ${synthesis}`, `${body} in ${sign.name}, house ${house}`).not.toMatch(ROMANCE);
          expect(where, `${body} in house ${house}`).not.toMatch(CAREER);
        }
      }
    }
    for (const [a, type, b] of pairs) expect(aspectLine(a, type, b, true), `${a} ${type} ${b}`).not.toMatch(ROMANCE);
    // The patterns would catch it: an adult's readings do speak of these.
    expect(houseTheme(5)).toMatch(ROMANCE);
    expect(houseTheme(10)).toMatch(CAREER);
    expect(placementContext('Venus', 'libra', 5).what).toMatch(ROMANCE);
    expect(pairs.some(([a, type, b]) => ROMANCE.test(natalAspectLine(a, type, b)))).toBe(true);
  });

  it('leave an adult’s readings exactly as natal.ts and natal-context.ts write them', () => {
    for (const house of HOUSES) {
      expect(houseTheme(house)).toBe(NATAL_HOUSE_THEME[house]);
      for (const body of BODIES) {
        expect(houseLine(body, house)).toBe(planetInHouseLine(body, house));
        expect(placementFor(body, 'leo', house, -0.2)).toEqual(placementContext(body, 'leo', house, -0.2));
      }
    }
    for (const [a, type, b] of pairs) expect(aspectLine(a, type, b)).toBe(natalAspectLine(a, type, b));
  });

  it('change only the words that need changing', () => {
    expect(Object.keys(YOUNG_HOUSE_THEME)).toEqual(['5', '7', '8', '10']);
    for (const house of [1, 2, 3, 4, 6, 9, 11, 12]) {
      expect(houseTheme(house, true)).toBe(NATAL_HOUSE_THEME[house]);
      expect(houseLine('Venus', house, true)).toBe(planetInHouseLine('Venus', house));
    }
    expect(houseLine('Venus', 5, true)).toBe('Your Venus looks for beauty in the fifth house: pleasure, play, and what you make for its own sake.');
    expect(houseLine('Sun', 10, true)).toBe('Your Sun centers itself in the tenth house: school, goals, and what you want to be known for.');
    // A hand-written adult line gives way to the plain one.
    expect(houseLine('Neptune', 10)).toContain('The career refuses to stay literal');
    expect(houseLine('Neptune', 10, true)).toBe('Your Neptune is in the tenth house: school, goals, and what you want to be known for.');
    expect(houseLine('Mars', 7, true)).toBe('Your Mars is in the seventh house: friendship, the people you meet as equals.');
    // Venus keeps its affection and taste, without attraction.
    expect(placementFor('Venus', 'libra', 5, 1, true).what).toBe(YOUNG_VENUS_WHAT);
    expect(placementFor('Venus', 'libra', 5, 1, true).where).toBe('The fifth house brings it into pleasure, play, and what you make for its own sake.');
    expect(placementFor('Mars', 'aries', 3, 1, true)).toEqual(placementContext('Mars', 'aries', 3, 1));
    // Venus fused to Mars, in either order, and Venus's role in a composed line.
    expect(aspectLine('Venus', 'conjunction', 'Mars', true)).toBe(aspectLine('Mars', 'conjunction', 'Venus', true));
    expect(aspectLine('Venus', 'conjunction', 'Mars', true)).toMatch(/^Your Venus is fused to your Mars\. What you enjoy/u);
    expect(natalAspectLine('Venus', 'conjunction', 'Mars')).toMatch(/charm|appetite/u);
    expect(aspectLine('Venus', 'conjunction', 'Mars', true)).not.toMatch(/wanting|charm|appetite/u);
    expect(aspectLine('Venus', 'square', 'Mars', true)).toBe(natalAspectLine('Venus', 'square', 'Mars').replace('way of loving', 'way of caring'));
    expect(aspectLine('Venus', 'square', 'Mars', true)).toContain('Your way of caring and your drive');
  });

  it('write no dashes', () => {
    const young = [...Object.values(YOUNG_HOUSE_THEME), YOUNG_VENUS_WHAT, aspectLine('Venus', 'conjunction', 'Mars', true),
      ...HOUSES.map((house) => houseLine('Neptune', house, true)), ...HOUSES.map((house) => houseLine('Mars', house, true))];
    for (const line of young) expect(line).not.toMatch(/[\u2013\u2014]/u);
  });
});

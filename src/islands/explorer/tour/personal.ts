/**
 * One real sentence about the chart for each chapter of the guided tour, so
 * every chapter is about the person and not only about the diagram: the
 * reader's own chart says "your", somebody else's says "their". English
 * only, like the readings the tour borrows. Pure: it reads the scene the tour
 * already has and says nothing the chart does not settle.
 */
import { MANNERS } from '../../../lib/chart-words/manners';
import { SIGNS } from '../../../lib/signs';

/** What each house is about, first to twelfth, in everyday words. */
export const HOUSE_AREAS = [
  'yourself and first impressions', 'money and what you value', 'talk and everyday learning',
  'home and family', 'fun and creativity', 'routine and health', 'close one-on-one ties',
  'trust and what you share', 'travel and big ideas', 'career and reputation',
  'friends and groups', 'rest and time alone',
] as const;

/**
 * Under 18 the tenth house is read as school, never a career, as the chart
 * reader's cards read it (chart-words/copy.ts, birth-date-policy.ts).
 */
export const YOUNG_HOUSE_AREAS: Readonly<Record<number, string>> = { 10: 'school and goals' };

/** Each kind of aspect in plain words, as a beginner's chip and as a phrase. */
export const BEGINNER_ASPECTS: Readonly<Record<string, { chip: string; phrase: string }>> = {
  conjunction: { chip: 'Close pair', phrase: 'sitting close together' },
  sextile: { chip: 'Easy step', phrase: 'in easy step with each other' },
  trine: { chip: 'In sync', phrase: 'in easy flow with each other' },
  square: { chip: 'Push and pull', phrase: 'pulling against each other' },
  opposition: { chip: 'Face to face', phrase: 'facing each other across the chart' },
};

/** "Sun and Pluto sitting close together". */
export function plainAspect(a: string, type: string, b: string): string {
  const phrase = BEGINNER_ASPECTS[type]?.phrase ?? 'linked by an aspect';
  return `${a} and ${b} ${phrase}`;
}

const ordinal = (n: number) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
};
const signOf = (lon: number) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];

interface ThreadBody { body: string; lon: number; house?: number | null }
export interface ThreadInput {
  bodies: readonly ThreadBody[];
  asc: number | null;
  /** The loudest aspect the tour shows, if any. */
  loudest?: { a: string; b: string; type: string } | null;
  /** The Moon's sign is not settled without a birth time. */
  uncertainMoon: boolean;
  /**
   * The Sun's sign is not settled: without a birth time it was near a sign
   * boundary on the birth date, so the first screen names no Sun sign
   * either (chart-reveal.ts, settled-signs.ts).
   */
  uncertainSun?: boolean;
  /** Whose chart the tour is about: the reader's own, or somebody else's. */
  subject?: 'self' | 'other';
  /** Under 18 nothing is read as a career (YOUNG_HOUSE_AREAS). */
  young?: boolean;
}

export type ThreadChapter = 'zodiac' | 'horizon' | 'planets' | 'houses' | 'aspects';

/** A house's area for the person the chart belongs to: "what you value", or "what they value". */
function areaOf(house: number, other: boolean, young: boolean): string {
  const area = (young ? YOUNG_HOUSE_AREAS[house] : undefined) ?? HOUSE_AREAS[house - 1];
  return other ? area.replace('yourself', 'themselves').replace(/\byou\b/gu, 'they') : area;
}

export function personalThread(chapter: string, input: ThreadInput): string | null {
  const other = input.subject === 'other';
  const Your = other ? 'Their' : 'Your';
  const your = other ? 'their' : 'your';
  const find = (id: string) => input.bodies.find((row) => row.body === id);
  const sun = find('Sun');
  switch (chapter) {
    case 'zodiac':
      if (!sun) return null;
      // The first screen's rule: a Sun this close to a sign boundary on a date
      // without a birth time is given no sign, so the tour gives it none either.
      return input.uncertainSun
        ? `${Your} Sun was near a sign boundary on ${your} birth date, so a birth time is needed to be sure of its sign.`
        : `${Your} Sun sits in ${signOf(sun.lon).name}. That is the sign people mean when they ask for ${other ? 'theirs' : 'yours'}.`;
    case 'horizon':
      return input.asc === null ? null
        : `${Your} Rising sign is ${signOf(input.asc).name}: the sign coming up in the east as ${other ? 'they were' : 'you were'} born, and how people first meet ${other ? 'them' : 'you'}.`;
    case 'planets': {
      // An unsettled Moon says nothing: without a birth time the other planets
      // could be near a sign boundary too, and the tour names those elsewhere.
      const moon = input.uncertainMoon ? undefined : find('Moon');
      if (!moon) return null;
      const sign = signOf(moon.lon);
      const manner = MANNERS[SIGNS.indexOf(sign)];
      return `${Your} Moon is in ${sign.name}, ${/^[aeiou]/.test(manner) ? 'an' : 'a'} ${manner} sign: that is how ${your} feelings tend to move.`;
    }
    case 'houses':
      return sun?.house && !input.uncertainSun
        ? `${Your} Sun is in the ${ordinal(sun.house)} house, the area of ${areaOf(sun.house, other, input.young === true)}. That is where ${other ? 'they' : 'you'} most like to shine.`
        : null;
    case 'aspects':
      return input.loudest ? `${Your} loudest pattern: ${plainAspect(input.loudest.a, input.loudest.type, input.loudest.b)}.` : null;
    default:
      return null;
  }
}

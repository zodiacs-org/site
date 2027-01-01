/**
 * One real sentence about the reader's own chart for each chapter of the
 * guided tour, so every chapter is about them and not only about the
 * diagram. English only, like the readings the tour borrows. Pure: it reads
 * the scene the tour already has and says nothing the chart does not settle.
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
}

export type ThreadChapter = 'zodiac' | 'horizon' | 'planets' | 'houses' | 'aspects';

export function personalThread(chapter: string, input: ThreadInput): string | null {
  const find = (id: string) => input.bodies.find((row) => row.body === id);
  const sun = find('Sun');
  switch (chapter) {
    case 'zodiac':
      return sun ? `Your Sun sits in ${signOf(sun.lon).name}. That is the sign people mean when they ask for yours.` : null;
    case 'horizon':
      return input.asc === null ? null
        : `Your Rising sign is ${signOf(input.asc).name}: the sign coming up in the east as you were born, and how people first meet you.`;
    case 'planets': {
      // An unsettled Moon says nothing: without a birth time the other planets
      // could be changing signs too, and the tour names those elsewhere.
      const moon = input.uncertainMoon ? undefined : find('Moon');
      if (!moon) return null;
      const sign = signOf(moon.lon);
      const manner = MANNERS[SIGNS.indexOf(sign)];
      return `Your Moon is in ${sign.name}, ${/^[aeiou]/.test(manner) ? 'an' : 'a'} ${manner} sign: that is how your feelings tend to move.`;
    }
    case 'houses':
      return sun?.house ? `Your Sun is in the ${ordinal(sun.house)} house, the area of ${HOUSE_AREAS[sun.house - 1]}. That is where you most like to shine.` : null;
    case 'aspects':
      return input.loudest ? `Your loudest pattern: ${plainAspect(input.loudest.a, input.loudest.type, input.loudest.b)}.` : null;
    default:
      return null;
  }
}

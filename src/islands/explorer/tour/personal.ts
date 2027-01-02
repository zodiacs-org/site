/**
 * One real sentence about the chart for each chapter of the guided tour, so
 * every chapter opens on the person and not on the diagram, and one plain
 * sentence on why the chapter matters: the reader's own chart says "your",
 * somebody else's says "their". English only, like the readings the tour
 * borrows. Pure: it reads the scene the tour already has and says nothing the
 * chart does not settle.
 */
import { MANNERS } from '../../../lib/chart-words/manners';
import { settledSignIndex, signIndexOf } from '../../../lib/profile/settled-signs';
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

/** The summary of a beginner's fold for the lines on how the wheel is drawn. */
export const HOW_THIS_WORKS = 'How this works';

/**
 * The tour's lines on how the wheel is drawn (copy.ts). A beginner finds them
 * under "How this works", closed until opened, with the two demonstrations
 * below; the deeper levels read them where they stand.
 */
export const HOW_KEYS: ReadonlySet<string> = new Set([
  'zodiacBody1', 'zodiacBody2', 'horizonBody1', 'horizonBody2', 'no-housesBody1',
  'planetsBody1', 'housesBody1', 'housesBody2', 'aspectsBody1',
]);
/** The zodiac's turn to 0° Aries and the houses' other system, folded with those lines. */
export const HOW_FEATURES: ReadonlySet<string> = new Set(['anchor-rotate', 'house-morph']);

const ordinal = (n: number) => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
};
const signOf = (lon: number) => SIGNS[signIndexOf(lon)];
const article = (word: string) => (/^[aeiou]/u.test(word) ? 'an' : 'a');
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'] as const;
const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;
const list = (items: readonly string[]) => (items.length < 2
  ? items.join('')
  : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

const PLANETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const;
const ELEMENTS = ['fire', 'earth', 'air', 'water'] as const;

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
  /**
   * The chart has a birth time. Without one a planet is named in a sign only
   * when a whole day's motion keeps it there (settled-signs.ts).
   */
  timeKnown?: boolean;
  /** Whose chart the tour is about: the reader's own, or somebody else's. */
  subject?: 'self' | 'other';
  /** Under 18 nothing is read as a career (YOUNG_HOUSE_AREAS). */
  young?: boolean;
}

export type ThreadChapter = 'sky' | 'zodiac' | 'horizon' | 'no-houses' | 'planets' | 'houses' | 'aspects' | 'whole';

/** A house's area for the person the chart belongs to: "what you value", or "what they value". */
function areaOf(house: number, other: boolean, young: boolean): string {
  const area = (young ? YOUNG_HOUSE_AREAS[house] : undefined) ?? HOUSE_AREAS[house - 1];
  return other ? area.replace('yourself', 'themselves').replace(/\byou\b/gu, 'they') : area;
}

/** The sign a planet can be named in, or null when the chart leaves it to a birth time. */
function settledSign(input: ThreadInput, row: ThreadBody): number | null {
  if (row.body === 'Moon') return input.uncertainMoon ? null : signIndexOf(row.lon);
  if (row.body === 'Sun' && input.uncertainSun) return null;
  return settledSignIndex(row.body, row.lon, input.timeKnown === true);
}

/** When the Moon waits for a birth time, the next planet the chart settles speaks instead. */
const PLANET_TURNS: readonly (readonly [string, (your: string, you: string) => string])[] = [
  ['Mercury', (your) => `that is how ${your} mind tends to work`],
  ['Venus', (your) => `that is how ${your} taste tends to run`],
  ['Mars', (_, you) => `that is how ${you} tend to go after what ${you} want`],
  ['Jupiter', (_, you) => `that is how ${you} tend to grow`],
];

/**
 * The chart's balance of elements over its ten planets. Without a birth time
 * it counts only the planets the birth date settles, and says so.
 */
function balance(input: ThreadInput, your: string): string | null {
  const signs: number[] = [];
  for (const body of PLANETS) {
    const row = input.bodies.find((candidate) => candidate.body === body);
    const sign = row ? settledSign(input, row) : null;
    if (sign !== null) signs.push(sign);
  }
  const all = signs.length === PLANETS.length;
  if (signs.length < 5 || (!all && input.timeKnown === true)) return null;
  const counts = ELEMENTS.map((element) => signs.filter((sign) => SIGNS[sign].element === element).length);
  const top = Math.max(...counts);
  const leaders = ELEMENTS.filter((_, i) => counts[i] === top);
  const settled = `Of the ${WORDS[signs.length]} planets whose signs ${your} birth date settles`;
  if (leaders.length === 1) {
    return all
      ? `${capital(WORDS[top])} of ${your} ten planets are in ${leaders[0]} signs, more than in any other element.`
      : `${settled}, ${WORDS[top]} are in ${leaders[0]} signs, more than in any other element.`;
  }
  return all
    ? `${capital(list(leaders))} signs tie for the most of ${your} planets, with ${WORDS[top]} each.`
    : `${settled}, ${list(leaders)} signs tie for the most, with ${WORDS[top]} each.`;
}

export function personalThread(chapter: string, input: ThreadInput): string | null {
  const other = input.subject === 'other';
  const Your = other ? 'Their' : 'Your';
  const your = other ? 'their' : 'your';
  const find = (id: string) => input.bodies.find((row) => row.body === id);
  const sun = find('Sun');
  switch (chapter) {
    case 'sky':
      // The chapter opens on the chart's portrait (portrait.ts), which has no
      // line for a Sun that waits for a birth time: this is that line.
      return input.uncertainSun
        ? `${Your} chart is drawn from ${your} birth date alone. A birth time would settle which sign ${your} Sun is in, and add ${your} Rising sign.`
        : null;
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
    case 'no-houses':
      return input.asc === null ? `Without a birth time, ${your} chart has no Rising sign and no houses yet.` : null;
    case 'planets': {
      const moon = input.uncertainMoon ? undefined : find('Moon');
      if (moon) {
        const sign = signOf(moon.lon);
        const manner = MANNERS[SIGNS.indexOf(sign)];
        return `${Your} Moon is in ${sign.name}, ${article(manner)} ${manner} sign: that is how ${your} feelings tend to move.`;
      }
      // An unsettled Moon says nothing, and neither does a planet the birth
      // date leaves near a sign boundary.
      for (const [body, turn] of PLANET_TURNS) {
        const row = find(body);
        const index = row ? settledSign(input, row) : null;
        if (index === null) continue;
        const manner = MANNERS[index];
        return `${Your} ${body} is in ${SIGNS[index].name}, ${article(manner)} ${manner} sign: ${turn(your, other ? 'they' : 'you')}.`;
      }
      return null;
    }
    case 'houses':
      return sun?.house && !input.uncertainSun
        ? `${Your} Sun is in the ${ordinal(sun.house)} house, the area of ${areaOf(sun.house, other, input.young === true)}. That is where ${other ? 'they' : 'you'} most like to shine.`
        : null;
    case 'aspects':
      return input.loudest ? `${Your} loudest pattern: ${plainAspect(input.loudest.a, input.loudest.type, input.loudest.b)}.` : null;
    case 'whole':
      return balance(input, your);
    default:
      return null;
  }
}

/**
 * Why each chapter matters, in one plain sentence after its personal line.
 * The big three's own line already says it (copy.ts), so it has none here.
 */
export function chapterWhy(chapter: string, subject: 'self' | 'other' = 'self'): string | null {
  const other = subject === 'other';
  const Your = other ? 'Their' : 'Your';
  const your = other ? 'their' : 'your';
  const you = other ? 'them' : 'you';
  switch (chapter) {
    case 'sky':
      return `Astrology reads ${you} from this one picture of the sky, so every chapter after this comes back to it.`;
    case 'zodiac':
      return `Astrology reads each planet through the sign it sits in, so the signs set the style of ${your} whole chart.`;
    case 'horizon':
      return `${Your} Rising sign depends on ${your} birth time and place, which is why two people born on the same day can have different ones.`;
    case 'no-houses':
      return `The Rising sign and the houses describe how people first meet ${you} and where in life each planet tends to show up, so the tour waits for a birth time rather than guessing.`;
    case 'planets':
      return `Each planet stands for one part of ${you}, from how ${other ? 'they think' : 'you think'} to what drives ${you}.`;
    case 'houses':
      return `The houses are the areas of everyday life, so they show where each part of ${you} tends to play out.`;
    case 'aspects':
      return `Aspects show which parts of ${you} work together and which pull against each other, so the loudest one is a good place to start.`;
    case 'whole':
      return 'Astrology reads the balance of elements as the overall tone of a chart.';
    default:
      return null;
  }
}

/** A sentence of advice to the reader ("Choose a first step..."), which nobody gives about somebody else. */
const ADVICE = /^(?:Ask|Be|Before|Check|Choose|Decide|Define|Find|Give|Keep|Leave|Let|Look|Make|Name|Notice|Pick|Remember|See|Start|Take|Test|Try|Use|Watch|Write)\b/u;
/** "between you", "help you": the reader as the object, who becomes "them". */
const YOU_AS_OBJECT = /\b(?:about|against|around|at|between|by|for|from|gives?|helps?|into|lets?|makes?|of|on|pulls?|serves?|to|toward|with)\s+you\b/gu;

/**
 * The loudest aspect's plain meaning, from the chart's own aspect reading
 * (natal.ts, with a young chart's words from young-readings.ts). The
 * reader's own chart reads it as written. Somebody else's reads it in the
 * third person, without the advice meant for the reader.
 */
export function aspectMeaning(line: string, subject: 'self' | 'other' = 'self'): string {
  if (subject !== 'other') return line;
  return line
    .split(/(?<=\.)\s+(?=[A-Z])/u)
    .filter((sentence, index) => index === 0 || !ADVICE.test(sentence))
    .join(' ')
    .replace(YOU_AS_OBJECT, (words) => `${words.slice(0, -3)}them`)
    .replace(/\byourself\b/gu, 'themselves')
    .replace(/\byours\b/gu, 'theirs')
    .replace(/\byour\b/gu, 'their')
    .replace(/\bYour\b/gu, 'Their')
    .replace(/\byou\b/gu, 'they')
    .replace(/\bYou\b/gu, 'They');
}

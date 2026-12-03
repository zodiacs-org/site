/**
 * Daily love and career readings as the hosted answers give them, read day after day.
 *
 * The published editions are written a day at a time, and their love and career readings follow the slower planets:
 * a career reading can come back word for word while the Sun and Mercury stay in the same solar houses, and a love
 * reading's first paragraph while Venus does, often for days on end. Read together, in a week's list or a day after
 * the day before, they would say the same thing twice. So each career day gains one sentence on that day's Moon, its
 * degree and solar house from the edition's own noon position (fact:{date}:body:moon:1200z, the receipt the readings
 * already cite), and a love day whose first paragraph repeats the day before's says that Venus is still there
 * instead: the second day of such a run carries the last conversation forward, and every later day names that day's
 * Moon from the same receipt, so no two days of a run open alike. The rest of each reading is the published text. The
 * site's pages keep theirs. Pure: nothing is stored or logged.
 */
import { HOUSE_THEME } from '../lib/daily';
import { SIGNS } from '../lib/signs';
import { softenHealth } from './features/reading-guards';
import { addDays, type HoroscopeWindow } from './horoscope/window';

type Paragraph = { heading?: string; text: string };
type DailyFocus = 'love' | 'career';

const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const signIndex = (slug: string) => SIGNS.findIndex((sign) => sign.slug === slug);

/** The day's Moon from the edition's own noon position: its sign and whole degree, or null when the window has none. */
function moonOn(window: HoroscopeWindow, date: string): { sign: number; degree: number } | null {
  const moon = window.evidence[`fact:${date}:body:moon:1200z`];
  const sign = moon?.sign ? signIndex(moon.sign) : -1;
  return moon && sign >= 0 && typeof moon.degree === 'number' ? { sign, degree: Math.floor(moon.degree) } : null;
}

/** The houses whose themes the day's work reads in its own words: no romance, children or intimacy at work. */
const CAREER_THEME: Partial<Record<number, string>> = {
  5: 'creativity, play, and enjoyment',
  8: 'shared budgets, commitments, and what you build with others',
};

/** "The Moon, at 8° Libra in your third solar house, brings messages, errands, siblings, and your local community into the day's work." */
export function careerMoonSentence(window: HoroscopeWindow, sign: string, date: string): string | null {
  const moon = moonOn(window, date);
  const own = signIndex(sign);
  if (!moon || own < 0) return null;
  const house = ((moon.sign - own + 12) % 12) + 1;
  const theme = CAREER_THEME[house] ?? softenHealth(HOUSE_THEME[house]);
  return `The Moon, at ${moon.degree}° ${SIGNS[moon.sign].name} in your ${ORDINAL[house]} solar house, brings ${theme} into the day's work.`;
}

const LOVE_LEAD = /^(?:[^.]+\.\s+)?(For [A-Z][a-z]+, [^.]+\.)\s+Venus brings (.+) into the relationship foreground\.$/u;

/**
 * The first paragraph of a love day that opens as the days straight before it did, said as Venus staying where it
 * was: on the second day of the run it carries the last conversation forward, and on each later day it names that
 * day's Moon, which is somewhere new every day. Null when the paragraph is not Venus's, or a later day has no Moon.
 */
function loveStillParagraph(window: HoroscopeWindow, date: string, text: string, daysBefore: number): string | null {
  const parts = LOVE_LEAD.exec(text);
  if (!parts) return null;
  const [, signLine, theme] = parts;
  if (daysBefore === 1) return `Venus is still bringing ${theme} into the relationship foreground, so carry the last conversation forward rather than starting it over. ${signLine}`;
  const moon = moonOn(window, date);
  if (!moon) return null;
  return `The Moon has moved on to ${moon.degree}° ${SIGNS[moon.sign].name}, but Venus keeps ${theme} in the relationship foreground for another day, so build on what is already understood rather than asking for it again. ${signLine}`;
}

/** The published passages of one day's love or career reading, or null when there is none. */
function passagesOn(window: HoroscopeWindow, sign: string, focus: DailyFocus, date: string): string[] | null {
  const reading = window.editions.find((edition) => edition.anchorDate === date)?.signs[sign as keyof HoroscopeWindow['editions'][number]['signs']]?.[focus];
  return reading && reading.status === 'publishable' ? reading.passages.map((passage) => passage.text) : null;
}

/** How many days straight before this one the window's love reading opened with this same published paragraph. */
function loveDaysBefore(window: HoroscopeWindow, sign: string, date: string, first: string): number {
  let days = 0;
  while (passagesOn(window, sign, 'love', addDays(date, -(days + 1)))?.[0] === first) days += 1;
  return days;
}

/**
 * One day's love or career paragraphs, as published, made distinct from the days before: a career day gains its Moon
 * sentence, and a love day's first paragraph, when the days straight before it opened with the same words, says
 * Venus is still there, in its own words for the second day of the run and with the day's Moon after that. Any other
 * focus, or a day the window has no Moon for, comes back as it is.
 */
export function distinctDailyReading(window: HoroscopeWindow, sign: string, focus: string, date: string, paragraphs: readonly Paragraph[]): Paragraph[] {
  if (focus === 'career') {
    const moon = careerMoonSentence(window, sign, date);
    return moon ? [...paragraphs, { text: moon }] : [...paragraphs];
  }
  if (focus === 'love' && paragraphs.length) {
    const daysBefore = loveDaysBefore(window, sign, date, paragraphs[0].text);
    const still = daysBefore ? loveStillParagraph(window, date, paragraphs[0].text, daysBefore) : null;
    if (still) return [{ ...paragraphs[0], text: still }, ...paragraphs.slice(1)];
  }
  return [...paragraphs];
}

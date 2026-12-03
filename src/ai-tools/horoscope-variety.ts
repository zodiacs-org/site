/**
 * Daily love and career readings as the hosted answers give them, read day after day.
 *
 * The published editions are written a day at a time, and their love and career readings follow the slower planets:
 * a career reading can come back word for word while the Sun and Mercury stay in the same solar houses, and a love
 * reading's first paragraph while Venus does. Read together, in a week's list or a day after the day before, they
 * would say the same thing twice. So each career day gains one sentence on that day's Moon, its degree and solar
 * house from the edition's own noon position (fact:{date}:body:moon:1200z, the receipt the readings already cite),
 * and a love day whose first paragraph repeats the day before's says that Venus is still there instead. The rest of
 * each reading is the published text. The site's pages keep theirs. Pure: nothing is stored or logged.
 */
import { HOUSE_THEME } from '../lib/daily';
import { SIGNS } from '../lib/signs';
import { softenHealth } from './features/reading-guards';
import { addDays, type HoroscopeWindow } from './horoscope/window';

type Paragraph = { heading?: string; text: string };
type DailyFocus = 'love' | 'career';

const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const signIndex = (slug: string) => SIGNS.findIndex((sign) => sign.slug === slug);

/** "The Moon, at 8° Libra in your third solar house, brings messages, errands, siblings, and your local community into the day's work." */
export function careerMoonSentence(window: HoroscopeWindow, sign: string, date: string): string | null {
  const moon = window.evidence[`fact:${date}:body:moon:1200z`];
  const at = moon?.sign ? signIndex(moon.sign) : -1;
  const own = signIndex(sign);
  if (!moon || at < 0 || own < 0 || typeof moon.degree !== 'number') return null;
  const house = ((at - own + 12) % 12) + 1;
  const theme = softenHealth(HOUSE_THEME[house]);
  return `The Moon, at ${Math.floor(moon.degree)}° ${SIGNS[at].name} in your ${ORDINAL[house]} solar house, brings ${theme} into the day's work.`;
}

const LOVE_LEAD = /^(?:[^.]+\.\s+)?(For [A-Z][a-z]+, [^.]+\.)\s+Venus brings (.+) into the relationship foreground\.$/u;

/** The first paragraph of a love day whose Venus paragraph is the day before's, said as Venus staying where it was. */
function loveStillParagraph(text: string): string | null {
  const parts = LOVE_LEAD.exec(text);
  if (!parts) return null;
  const [, signLine, theme] = parts;
  return `Venus is still bringing ${theme} into the relationship foreground, so carry the last conversation forward rather than starting it over. ${signLine}`;
}

/** The published passages of one day's love or career reading, or null when there is none. */
function passagesOn(window: HoroscopeWindow, sign: string, focus: DailyFocus, date: string): string[] | null {
  const reading = window.editions.find((edition) => edition.anchorDate === date)?.signs[sign as keyof HoroscopeWindow['editions'][number]['signs']]?.[focus];
  return reading && reading.status === 'publishable' ? reading.passages.map((passage) => passage.text) : null;
}

/**
 * One day's love or career paragraphs, as published, made distinct from the day before's: a career day gains its
 * Moon sentence, and a love day's first paragraph, when it repeats the day before's word for word, says Venus is
 * still there. Any other focus, or a day the window has no Moon for, comes back as it is.
 */
export function distinctDailyReading(window: HoroscopeWindow, sign: string, focus: string, date: string, paragraphs: readonly Paragraph[]): Paragraph[] {
  if (focus === 'career') {
    const moon = careerMoonSentence(window, sign, date);
    return moon ? [...paragraphs, { text: moon }] : [...paragraphs];
  }
  if (focus === 'love' && paragraphs.length) {
    const before = passagesOn(window, sign, 'love', addDays(date, -1));
    if (before?.[0] && before[0] === paragraphs[0].text) {
      const still = loveStillParagraph(paragraphs[0].text);
      if (still) return [{ ...paragraphs[0], text: still }, ...paragraphs.slice(1)];
    }
  }
  return [...paragraphs];
}

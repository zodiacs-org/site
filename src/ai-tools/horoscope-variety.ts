/**
 * Daily love and career readings as the hosted answers give them, read day after day.
 *
 * The published editions are written a day at a time, and their love and career readings follow the slower planets:
 * a career reading can come back word for word while the Sun and Mercury stay in the same solar houses, and a love
 * reading's first paragraph while Venus does, often for days on end. Read together, in a week's list or a day after
 * the day before, they would say the same thing twice. So each career day gains one sentence on that day's Moon, its
 * degree and solar house from the edition's own noon position (fact:{date}:body:moon:1200z, the receipt the readings
 * already cite), and a love day whose first paragraph repeats the day before's says that Venus is still there
 * instead, in words that depend on the day alone, so a reader who asks every morning never reads the same opening on
 * two days running. Days alternate: on one the opening leads with that day's Moon, its degree and solar house, and on
 * the next it carries the last conversation forward, naming the sign the Moon stays in; a day the Moon has changed sign
 * since the day before always leads with the Moon. The rest of each reading is the published text. The site's pages
 * keep theirs. Readings dated 1 January 2027 or later are led by the day's own Moon already (MOON_LED_LINES_FROM in
 * src/lib/horoscope-program.ts), so they come back as published.
 *
 * The same receipts give a daily answer its look at the next day's Moon, and the module keeps the hosted answers' other
 * horoscope wording in one place: the welcome when no sign is chosen yet, the dates that can be opened when a reading
 * cannot, and the yearly readings' run-on sentences said as two. Pure: nothing is stored or logged.
 */
import { HOUSE_THEME } from '../lib/daily';
import { SIGNS } from '../lib/signs';
import { softenHealth } from './features/reading-guards';
import { dayLabel } from './horoscope/reading';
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

/** The solar house a sign index falls in, counted from the reader's Sun sign. */
const solarHouse = (sign: number, own: number) => ((sign - own + 12) % 12) + 1;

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
  const house = solarHouse(moon.sign, own);
  const theme = CAREER_THEME[house] ?? softenHealth(HOUSE_THEME[house]);
  return `The Moon, at ${moon.degree}° ${SIGNS[moon.sign].name} in your ${ORDINAL[house]} solar house, brings ${theme} into the day's work.`;
}

const LOVE_LEAD = /^(?:[^.]+\.\s+)?(For [A-Z][a-z]+, [^.]+\.)\s+Venus brings (.+) into the relationship foreground\.$/u;

/** Days since 1 January 1970: the cadence repeat days alternate on, the same whichever window a day is read in. */
const dayNumber = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/**
 * The first paragraph of a love day that opens as the day before did, said as Venus staying where it was. The words
 * depend on the day alone, so the day reads the same in every window and two days running never read alike: a day the
 * Moon has changed sign since the day before, and every odd-numbered day, leads with that day's Moon, its degree and
 * solar house; the other days carry the last conversation forward, naming the sign the Moon stays in. Every sentence
 * rests on the edition's noon receipts (fact:{date}:body:moon:1200z). Null when the paragraph is not Venus's.
 */
function loveStillParagraph(window: HoroscopeWindow, sign: string, date: string, text: string): string | null {
  const parts = LOVE_LEAD.exec(text);
  if (!parts) return null;
  const [, signLine, theme] = parts;
  const moon = moonOn(window, date);
  const before = moonOn(window, addDays(date, -1));
  const own = signIndex(sign);
  const odd = dayNumber(date) % 2 === 1;
  if (moon && own >= 0 && (odd || (before && before.sign !== moon.sign))) {
    return `The Moon has moved on to ${moon.degree}° ${SIGNS[moon.sign].name} in your ${ORDINAL[solarHouse(moon.sign, own)]} solar house, but Venus keeps ${theme} in the relationship foreground for another day, so build on what is already understood rather than asking for it again. ${signLine}`;
  }
  // Without the day's Moon an odd day still reads differently from the even days either side of it.
  if (odd) return `Venus holds ${theme} in the relationship foreground for another day, so build on what is already understood rather than asking for it again. ${signLine}`;
  const stays = moon && before && moon.sign === before.sign ? ` while the Moon stays in ${SIGNS[moon.sign].name}` : '';
  return `Venus is still bringing ${theme} into the relationship foreground${stays}, so carry the last conversation forward rather than starting it over. ${signLine}`;
}

/** The published passages of one day's love or career reading, or null when there is none. */
function passagesOn(window: HoroscopeWindow, sign: string, focus: DailyFocus, date: string): string[] | null {
  const reading = window.editions.find((edition) => edition.anchorDate === date)?.signs[sign as keyof HoroscopeWindow['editions'][number]['signs']]?.[focus];
  return reading && reading.status === 'publishable' ? reading.passages.map((passage) => passage.text) : null;
}

/** Whether the day before opened its love reading with this same published paragraph. */
function repeatsDayBefore(window: HoroscopeWindow, sign: string, date: string, first: string): boolean {
  return passagesOn(window, sign, 'love', addDays(date, -1))?.[0] === first;
}

/** Whether a day's published career reading already speaks of that day's own Moon, by the receipts it cites. */
function namesOwnMoon(window: HoroscopeWindow, sign: string, date: string): boolean {
  const edition = window.editions.find((entry) => entry.anchorDate === date);
  return edition?.signs[sign as WindowSign]?.career.passages.some((passage) => passage.evidenceRefs.includes(`fact:${date}:body:moon:1200z`)) ?? false;
}

/**
 * One day's love or career paragraphs, as published, made distinct from the days before: a career day that does not
 * speak of its own Moon gains its Moon sentence, and a love day's first paragraph, when the day before opened with the
 * same words, says Venus is still there, in words of that day's own (loveStillParagraph). Any other focus comes back
 * as it is.
 */
export function distinctDailyReading(window: HoroscopeWindow, sign: string, focus: string, date: string, paragraphs: readonly Paragraph[]): Paragraph[] {
  if (focus === 'career') {
    const moon = namesOwnMoon(window, sign, date) ? null : careerMoonSentence(window, sign, date);
    return moon ? [...paragraphs, { text: moon }] : [...paragraphs];
  }
  if (focus === 'love' && paragraphs.length && repeatsDayBefore(window, sign, date, paragraphs[0].text)) {
    const still = loveStillParagraph(window, sign, date, paragraphs[0].text);
    if (still) return [{ ...paragraphs[0], text: still }, ...paragraphs.slice(1)];
  }
  return [...paragraphs];
}

/**
 * A daily reading's look ahead, from the next edition's noon Moon (fact:{next}:body:moon:1200z): "By tomorrow the Moon
 * has moved into Sagittarius, your ninth solar house, turning attention to travel, learning, beliefs, and long-term
 * plans." When the Moon is still in the same sign it says so, and names the house it moves on through; without the
 * day's own Moon it says only where the Moon will be. `today` is the reader's own date: the day after it is
 * "tomorrow", any other day is named. When the window holds no edition for the next day, its reading is not published
 * yet, and the answer says when it appears, as the unpublished days' message does, even if another reading cites that
 * day's Moon. Null when the next edition is there but its Moon is not, so nothing is invented. Career readings name
 * the house as work reads it. Under-18 softening is the caller's.
 */
export function nextDayPreview(window: HoroscopeWindow, sign: string, focus: string, date: string, today: string): string | null {
  const next = addDays(date, 1);
  if (!window.editions.some((edition) => edition.anchorDate === next)) return `The reading for ${dayLabel(next)} isn't published yet: each day's reading appears the day before, so check back for it.`;
  const named = date === today ? null : dayLabel(next);
  const ahead = moonOn(window, next);
  const now = moonOn(window, date);
  const own = signIndex(sign);
  if (!ahead || own < 0) return null;
  const house = solarHouse(ahead.sign, own);
  const theme = softenHealth((focus === 'career' ? CAREER_THEME[house] : undefined) ?? HOUSE_THEME[house]);
  const name = SIGNS[ahead.sign].name;
  const when = named ? `On ${named}` : 'Tomorrow';
  // Without the day's own Moon there is nothing to compare with, so the sentence says only where the Moon will be.
  if (!now) return `${when} the Moon is in ${name}, your ${ORDINAL[house]} solar house, turning attention to ${theme}.`;
  return now.sign === ahead.sign
    ? `${when} the Moon is still in ${name}, moving on through your ${ORDINAL[house]} solar house and keeping ${theme} in view.`
    : `By ${named ?? 'tomorrow'} the Moon has moved into ${name}, your ${ORDINAL[house]} solar house, turning attention to ${theme}.`;
}

/** "a", "a and b", "a, b or c". */
function listOr(items: readonly string[]): string {
  return items.length < 3 ? items.join(' or ') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}

/**
 * Said when get_horoscope is asked with no sign: what the reader can open once they pick theirs. Love is offered only
 * when a love reading can be given (never with a birth date under 18), and a love reading asked for under 18 is
 * answered first, since nothing is shown yet. A week asked for by date is "a weekly horoscope", since it may not be
 * this week. The personal week is offered only where the server gives one: offered when no birth date came with the
 * call, and said to be there when one did.
 */
export function chooseSignMessage(options: { period: 'day' | 'week'; today: boolean; dated: boolean; dateLabel: string; love: boolean; loveWithheld: boolean; personal: 'offer' | 'given' | 'none' }): string {
  const kinds = options.love ? 'general, love, or career horoscope' : 'general or career horoscope';
  const what = options.period === 'week'
    ? options.dated ? 'a weekly horoscope' : "this week's horoscope"
    : options.today ? `today's ${kinds}` : `the ${kinds} for ${options.dateLabel}`;
  const given = ' Your personal week, read from your birth date, is here already.';
  if (options.loveWithheld) {
    return `Love readings are for adults (18 and over), so once you pick your Sun sign you will get the general reading instead.${options.personal === 'given' ? given : ''}`;
  }
  const personal = options.personal === 'offer'
    ? ', or share your birth date for a personal weekly forecast.'
    : options.personal === 'given' ? `.${given}` : '.';
  return `Pick your Sun sign to read ${what}${personal}`;
}

type WindowSign = keyof HoroscopeWindow['editions'][number]['signs'];
const longDay = (date: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00Z`));

/**
 * Said with a reading that cannot be opened: the dates, or for a week the weeks, whose reading of the same sign and
 * focus can be opened right now. Null when the window has none.
 */
export function openableReadings(window: HoroscopeWindow, sign: string, period: 'day' | 'week', focus: string): string | null {
  const Sign = `${sign.charAt(0).toUpperCase()}${sign.slice(1)}`;
  const readings = window.editions.map((edition) => ({ date: edition.anchorDate, reading: edition.signs[sign as WindowSign]?.[period === 'week' ? 'weekly' : focus === 'general' ? 'today' : focus as 'love' | 'career'] }))
    .filter((entry) => entry.reading?.status === 'publishable');
  if (!readings.length) return null;
  if (period === 'week') {
    const weeks = [...new Set(readings.map(({ reading }) => `the week of ${longDay(reading!.period.from)} to ${longDay(reading!.period.through)}`))];
    return `You can open ${Sign}'s weekly reading for ${listOr(weeks)} right now.`;
  }
  const kind = focus === 'general' ? '' : `${focus} `;
  return `You can open ${Sign}'s ${kind}reading for ${listOr(readings.map(({ date }) => dayLabel(date)))} right now.`;
}

/** The twelve areas the yearly readings name each solar house by (src/lib/horoscope-program.ts, HOUSE_SECTION). */
const YEAR_AREAS = '(?:identity and first moves|money and self-worth|messages and learning|home and family|creativity, pleasure, and romance|routines and workload|partnerships and agreements|shared commitments and intimacy|study and wider horizons|career and visibility|friends and future plans|rest and closure)';

/**
 * The yearly readings' theme sections join the sign's own sentence to the practice that follows it with a comma
 * ("before the other person has entered it, for friends and future plans, start with what can be observed"). Each join
 * is one of four fixed practices on one of twelve fixed areas, so it is said as two sentences without touching any
 * other comma; and the routine's step reads as a promise to the year, not the week, in a reading of a year.
 */
const YEARLY_SPLICES: readonly (readonly [RegExp, string])[] = [
  [new RegExp(`, for (${YEAR_AREAS}), start with what can be observed: `, 'gu'), '. For $1, start with what can be observed: '],
  [new RegExp(`, measure the capacity, ownership, deadline, and finished handoff attached to (${YEAR_AREAS})\\.`, 'gu'), '. Measure the capacity, ownership, deadline, and finished handoff attached to $1.'],
  [new RegExp(`, while handling (${YEAR_AREAS}), protect the private base through `, 'gu'), '. While handling $1, protect the private base through '],
  [new RegExp(`, treat (${YEAR_AREAS}) as personal practice by choosing one behavior you can try more than once\\.`, 'gu'), '. Treat $1 as personal practice by choosing one behavior you can try more than once.'],
  [/\bbefore adding another promise to the week\b/gu, 'before adding another promise to the year'],
];

/** A yearly reading's paragraph with its run-on joins said as two sentences (YEARLY_SPLICES). */
export function yearlyGrammar(text: string): string {
  return YEARLY_SPLICES.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

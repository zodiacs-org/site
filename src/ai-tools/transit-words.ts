/**
 * Transit and year-ahead sentences for the hosted answers, from the site's own wording (src/lib/transits.ts,
 * src/lib/year-ahead.ts) with three things put right for an answer read as a whole: a generous planet in a hard
 * aspect no longer reads as a contradiction, an eclipse names what it touches in plain words, and dates are written
 * as the rest of each answer writes them (6 February 2027, not Feb 6, 2027). The site's pages keep their own words.
 * Pure: nothing is stored or logged.
 */
import { BODY_ROLE } from '../lib/compat';
import type { EclipseHit } from '../lib/upcoming';

/**
 * Pairings whose two halves pull against each other, reworded. "Jupiter pushes against your drive: a generous stretch
 * of confidence, friction that will not resolve on its own" reads as two readings at once; the square from Jupiter is
 * read in astrology as too much of a good thing. Natal Jupiter's "appetite for more" reads as greed in a sentence of its
 * own, so it is said as the growth and reach Jupiter stands for (under 18, softenMinorServer says "hunger to grow").
 */
const REWORDED: readonly (readonly [string, string])[] = [
  ['a generous stretch of confidence, friction that will not resolve on its own', 'a generous stretch that can tip into overreach, friction that eases once you set limits'],
  ['appetite for more', 'sense of growth and reach'],
];

/**
 * A transit sentence with any self-contradicting pairing reworded, and the Sun or the Moon that opens a sentence
 * given its article: "Moon sits on your natal rising degree" reads "The Moon sits on your natal rising degree".
 */
export function polishTransitLine(text: string): string {
  return REWORDED.reduce((out, [from, to]) => out.replaceAll(from, to), text)
    .replace(/(^|[.!?] )(Sun|Moon) (?!and )/gu, '$1The $2 ');
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DATE = new RegExp(`\\b(${SHORT_MONTHS.join('|')}) (\\d{1,2}), (\\d{4})\\b`, 'gu');

/** "Jul 26, 2027" in a year-ahead sentence written as "26 July 2027". */
export function longDates(text: string): string {
  return text.replace(SHORT_DATE, (_match, month: string, day: string, year: string) => `${Number(day)} ${MONTHS[SHORT_MONTHS.indexOf(month)]} ${year}`);
}

/** The date of an instant, UTC, as "6 February 2027". */
function longDay(iso: string): string {
  const at = new Date(iso);
  return `${at.getUTCDate()} ${MONTHS[at.getUTCMonth()]} ${at.getUTCFullYear()}`;
}

/**
 * One sentence for an eclipse that falls on or opposite a natal planet: "The annular solar eclipse of 6 February 2027
 * (17.6° Aquarius) falls on your natal Saturn. Astrology reads an eclipse there as speeding up what Saturn stands for
 * in your chart: your sense of duty."
 */
export function eclipseHitSentence(hit: EclipseHit): string {
  const eclipse = hit.eclipse;
  const where = hit.contact === 'conjunction' ? `falls on your natal ${hit.body}` : `falls opposite your natal ${hit.body}`;
  const sign = eclipse.sign.charAt(0).toUpperCase() + eclipse.sign.slice(1);
  const role = BODY_ROLE[hit.body] ?? hit.body.toLowerCase();
  const body = hit.body === 'Sun' || hit.body === 'Moon' ? `the ${hit.body}` : hit.body;
  return `The ${eclipse.kind} ${eclipse.type} eclipse of ${longDay(eclipse.peak)} (${eclipse.degree.toFixed(1)}° ${sign}) ${where}. Astrology reads an eclipse there as speeding up what ${body} stands for in your chart: your ${role}.`;
}

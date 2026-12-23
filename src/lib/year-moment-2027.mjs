/**
 * Each sign's biggest moment of 2027, for the share card of its 2027 horoscope
 * (`npm run data:og -- --only-year-moment-cards`) and the top of the page it
 * opens (src/components/HoroscopeYearMoment.astro).
 *
 * All twelve signs share one sky, so the rule decides which part of it is a
 * sign's own. The strongest places in a chart are its four corners: the sign
 * itself, home (the fourth sign from it), partners (the seventh) and career
 * (the tenth). A sign takes the biggest event of the year that falls on one of
 * its corners: a solar eclipse first, then Jupiter changing sign, then Saturn
 * turning forward. When two solar eclipses qualify, the one in the sign itself
 * comes first, then the total one. The lunar eclipses of 2027 are too faint for
 * any eye to see, so they are not counted.
 *
 * The words are written here; year-moment-2027.test.ts works the rule out again
 * from the site's own data and NASA's instants, and holds every card to the
 * page it opens, whose reading names the same date.
 */
import { OG_EN } from '../strings/seo.en.mjs';
import { OG_SIGNS } from '../strings/seo.signs.mjs';

/** The folder of the cards. The 2027 cards they replace stay published in og/v10 for links already shared. */
export const YEAR_MOMENT_ART_CARD_DIR = '/assets/og/v12/horoscope';
/** The twelve cards came to under 1 MiB when they were first drawn. */
export const YEAR_MOMENT_ART_CARDS_MAX_TOTAL_BYTES = 2 * 1024 * 1024;

export const YEAR_MOMENT_KICKER = 'Biggest moment of 2027';

/** What each corner of the chart is about, by house, in the card's last line. */
export const YEAR_MOMENT_CORNERS = Object.freeze({
  1: 'It lands on you: who you are and what you start.',
  4: 'It lands on home: family, roots and private life.',
  7: 'It lands on your closest ties: partners and agreements.',
  10: 'It lands on work: career, reputation and goals.',
});

const ECLIPSE = 'A total solar eclipse in Leo.';
const JUPITER = 'Jupiter, the planet of growth, enters Virgo.';
const SATURN = 'Saturn, the planet of long work, turns forward in Aries.';

/**
 * @typedef {'eclipse' | 'jupiter' | 'saturn'} YearMomentKind
 * @typedef {{ kind: YearMomentKind, at: string, house: 1 | 4 | 7 | 10, line: string }} YearMoment
 */

/** The moment of each sign: the UTC minute, the house it falls in and the sentence that names it. @type {Readonly<Record<string, YearMoment>>} */
export const YEAR_MOMENTS_2027 = Object.freeze({
  aries: { kind: 'saturn', at: '2027-12-24T02:46Z', house: 1, line: 'Saturn turns forward in your own sign.' },
  taurus: { kind: 'eclipse', at: '2027-08-02T10:06Z', house: 4, line: ECLIPSE },
  gemini: { kind: 'jupiter', at: '2027-07-26T04:49Z', house: 4, line: JUPITER },
  cancer: { kind: 'saturn', at: '2027-12-24T02:46Z', house: 10, line: SATURN },
  leo: { kind: 'eclipse', at: '2027-08-02T10:06Z', house: 1, line: 'A total solar eclipse in your own sign.' },
  virgo: { kind: 'jupiter', at: '2027-07-26T04:49Z', house: 1, line: 'Jupiter returns to your sign for the first time since 2016.' },
  libra: { kind: 'saturn', at: '2027-12-24T02:46Z', house: 7, line: SATURN },
  scorpio: { kind: 'eclipse', at: '2027-08-02T10:06Z', house: 10, line: ECLIPSE },
  sagittarius: { kind: 'jupiter', at: '2027-07-26T04:49Z', house: 10, line: 'Jupiter, your ruling planet, enters Virgo.' },
  capricorn: { kind: 'saturn', at: '2027-12-24T02:46Z', house: 4, line: 'Saturn, your ruling planet, turns forward in Aries.' },
  aquarius: { kind: 'eclipse', at: '2027-02-06T15:59Z', house: 1, line: 'A ring of fire solar eclipse in your own sign.' },
  pisces: { kind: 'jupiter', at: '2027-07-26T04:49Z', house: 7, line: JUPITER },
});

const DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** @param {string} slug */
function momentOf(slug) {
  const moment = Object.hasOwn(YEAR_MOMENTS_2027, slug) ? YEAR_MOMENTS_2027[slug] : undefined;
  if (!moment) throw new Error(`year-moment-2027: unknown sign ${slug}`);
  return moment;
}

/**
 * The words on a sign's card.
 * @param {string} slug
 * @returns {{ kicker: string, name: string, date: string, line: string, sub: string }}
 */
export function yearMomentCardCopy(slug) {
  const moment = momentOf(slug);
  return Object.freeze({
    kicker: YEAR_MOMENT_KICKER,
    name: OG_EN.signNames[/** @type {keyof typeof OG_EN.signNames} */ (slug)],
    date: DAY.format(new Date(moment.at)),
    line: moment.line,
    sub: YEAR_MOMENT_CORNERS[moment.house],
  });
}

/** The UTC minute of a sign's moment, `2027-08-02T10:06Z`: the card prints its day, the page its time too. @param {string} slug */
export function yearMomentAt(slug) {
  return momentOf(slug).at;
}

/** `/assets/og/v12/horoscope/aries-2027.jpg`. @param {string} slug */
export function yearMomentArtCard(slug) {
  momentOf(slug);
  return `${YEAR_MOMENT_ART_CARD_DIR}/${slug}-2027.jpg`;
}

/** What the card shows, for a reader who cannot see it. @param {string} slug */
export function yearMomentCardAlt(slug) {
  const { name, date, line, sub } = yearMomentCardCopy(slug);
  return `${name}, biggest moment of 2027: ${date} UTC. ${line} ${sub}`;
}

export const YEAR_MOMENT_ART_CARDS = Object.freeze(OG_SIGNS.map((sign) => yearMomentArtCard(sign.slug)));

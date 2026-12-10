/**
 * The one line other pages use to point to the 2027 almanac: the birth chart
 * result (src/islands/ChartCalculator.tsx) and the good day finder's results
 * (src/islands/GoodDayFinder.tsx). Its words name only what every build
 * gives, January 2027 read from the reader's own chart, so a
 * build with the checkout off shows no price, payment or locked month through
 * it (docs/positioning/site.md); yearbook.test.ts holds it to the same rule as
 * the almanac page's own words. English only, as the almanac is. The path is
 * written out rather than imported from ./edition.ts, which would add that
 * whole module to the birth chart page's first load; the test holds the two
 * equal.
 */
export const ALMANAC_LINK = Object.freeze({
  href: '/2027-yearbook/',
  /** The link's own words. */
  label: 'Your January 2027 almanac',
  /** Said after the link. */
  rest: ': focus days, turning points and reset days from your own birth chart.',
});

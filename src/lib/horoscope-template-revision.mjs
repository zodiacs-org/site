import { OG_SIGNS } from '../strings/seo.signs.mjs';

/**
 * The last day the shared horoscope page template changed what every reading
 * page shows (2026-12-03: each reading prints its reading confidence label,
 * ZOD-431; 2026-11-26: the chart wheel tells its story once, an inline SVG
 * laid over the wheel image, src/components/HoroscopeWheelStory.astro;
 * 2026-11-06: the planets' ingress, station and aspect times are
 * NASA JPL's, src/lib/nasa-instants.ts; 2026-11-02: the 2026 yearly reading
 * joined each page's "More for" list; before it, 2026-10-16: labels set in the sans, the kicker moved
 * under the headline as a dateline, and dash punctuation). A reading page last changed
 * on the later of its own reading date, this one and its sign's painting's
 * (SIGN_PAINTING_LASTMOD below); the sitemap and
 * scripts/check-dist.mjs both read it from here.
 */
export const SHARED_HOROSCOPE_TEMPLATE_LASTMOD = '2026-12-03';

// The English HoroscopeProgramPage names each modality in a plain word beside
// it, "Cardinal (starter)", and shares one dated sentence from the reading
// (2027-01-02); before that (2026-12-24) it came to say what a reading is based
// on before its confidence label, and (2026-12-22) it opened a phone on the
// reading itself, under one way back. Its localized counterparts use their own
// templates and keep the shared date.
export const HOROSCOPE_TEMPLATE_LASTMOD = '2027-01-02';

// The English 2027 pages open on the moment their share cards name
// (src/components/HoroscopeYearMoment.astro, 2026-12-23), and on 2027-01-02
// took the template's modality words above. Only these twelve pages changed.
export const YEAR_2027_PAGES_LASTMOD = '2027-01-02';

/**
 * The last day a sign's painting (src/lib/sign-art.ts) changed what the pages
 * that show it say, by sign. The Vespro paintings and their descriptions
 * replace all twelve on the 13 December edition. A page that shows a
 * sign's painting last changed no earlier than its sign's day here: the
 * sign's guide, season page and reading pages, its pairs and its birthday
 * dates, and for Libra the rising sign pages, whose worked example is Libra
 * rising. The sitemap, the birthday pages and scripts/check-dist.mjs read it
 * from here.
 * @type {Readonly<Record<string, string>>}
 */
export const SIGN_PAINTING_LASTMOD = Object.freeze(
  Object.fromEntries(OG_SIGNS.map(({ slug }) => [slug, '2026-12-13'])),
);

/**
 * The later of a page's own date and the day its sign's painting last changed.
 * @param {string} sign
 * @param {string} date
 */
export function withSignPainting(sign, date) {
  return laterDate(date, SIGN_PAINTING_LASTMOD[sign] ?? date);
}

/** The later of two YYYY-MM-DD dates. */
export function laterDate(left, right) {
  return left > right ? left : right;
}

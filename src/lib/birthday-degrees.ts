/**
 * The website birthday pages' degrees, read from src/data/birthdays-precise.json
 * (six decimals) instead of birthdays.json (0.01°, about 36″), so a page's
 * arcminute is the truncated minute of the computed longitude and not of a
 * rounded copy; the generator checks that each stored value prints it. Since
 * 28 November 2026 the precise file is computed on DE440 and carries the cusp
 * dates' year tables too, so a page's ingress minutes agree with
 * sun-ingresses.json. The English birthday pages and hub take 2026-11-28 from
 * BIRTHDAY_DAY_UPDATED and BIRTHDAY_HUB_UPDATED (src/world-times/updated.ts);
 * translated birthday pages (which do not draw the English zodiac dial) take
 * BIRTHDAY_DE440_MODIFIED_AT only on the 37 dates in
 * BIRTHDAY_DE440_LOCALIZED_SLUGS whose cusp table copy, cusp minutes or Sun
 * degrees changed. birthdays.json and src/lib/birthdays.ts stay as they are because the
 * AI tools and the published developer plugin bundle them; this module is site
 * only. Both files come from scripts/build-birthdays.mjs.
 */
import birthdays from '../data/birthdays.json';
import precise from '../data/birthdays-precise.json';
import { decanSpan, type BirthdayEntry } from './birthdays';
import { formatLongitude } from './signs';

type PreciseDay = {
  lonMin: number;
  lonMax: number;
  nowLon: number;
  nowMoon: BirthdayEntry['now']['moonSign'];
  nowYear?: number;
  cusp?: BirthdayEntry['cusp'];
};
const PRECISE = precise.days as Record<string, PreciseDay>;
const ROUNDED = birthdays.days as Record<string, BirthdayEntry>;

/** The date's entry with its three longitudes at full stored precision, its site now-year reading, and its DE440 cusp table. */
export function preciseBirthdayEntry(slug: string, entry: BirthdayEntry): BirthdayEntry {
  const p = PRECISE[slug];
  if (!p) throw new Error(`No precise degrees for ${slug}; rerun scripts/build-birthdays.mjs`);
  return {
    ...entry,
    lonMin: p.lonMin,
    lonMax: p.lonMax,
    now: {
      year: p.nowYear ?? precise.nowYear,
      lon: p.nowLon,
      moonSign: p.nowMoon,
    },
    ...(p.cusp ? { cusp: p.cusp } : {}),
  };
}

/**
 * Degrees from the date's noon-UTC span to the nearest sign boundary, floored
 * to a tenth so that "at least N°" is never more than the computed margin.
 */
export function boundaryMargin(entry: BirthdayEntry): number {
  const norm = (lon: number) => ((lon % 360) + 360) % 360;
  const inLo = norm(entry.lonMin) % 30;
  const inHi = norm(entry.lonMax) % 30;
  return Math.floor(Math.min(inLo, 30 - inHi) * 10 + 1e-9) / 10;
}

/** The rounded margin the pages printed before 7 November 2026. */
function roundedMargin(entry: BirthdayEntry): number {
  const norm = (lon: number) => ((lon % 360) + 360) % 360;
  return Math.round(Math.min(norm(entry.lonMin) % 30, 30 - (norm(entry.lonMax) % 30)) * 10) / 10;
}

/** The date in force since the pages read the precise degrees. */
export const BIRTHDAY_PRECISE_DEGREES_MODIFIED_AT = '2026-11-07T00:00:00.000Z';

/** The date in force since the birthday pages read DE440 degrees and cusp tables. */
export const BIRTHDAY_DE440_MODIFIED_AT = '2026-11-28T00:00:00.000Z';

/**
 * The date the annual "This year" Sun and Moon readings in birthdays-precise.json
 * were last refreshed; bump alongside SITE_NOW_YEAR in scripts/build-birthdays.mjs
 * so English and translated birthday pages record the annual refresh in dateModified.
 */
export const BIRTHDAY_ANNUAL_READING_MODIFIED_AT = '2026-10-07T00:00:00.000Z';

/**
 * Dates whose translated birthday pages (which do not draw the English zodiac
 * dial) changed cusp table copy or minutes (all 29 cusp dates) or printed Sun
 * arcminutes (8 non-cusp dates) on DE440.
 */
export const BIRTHDAY_DE440_LOCALIZED_SLUGS: ReadonlySet<string> = new Set([
  'april-19',
  'april-20',
  'august-22',
  'august-23',
  'august-24',
  'august-25',
  'december-21',
  'december-22',
  'february-18',
  'february-19',
  'january-15',
  'january-19',
  'january-20',
  'january-21',
  'january-31',
  'july-14',
  'july-18',
  'july-22',
  'july-23',
  'june-19',
  'june-20',
  'june-21',
  'june-22',
  'march-20',
  'march-21',
  'may-20',
  'may-21',
  'may-30',
  'november-21',
  'november-22',
  'november-23',
  'october-22',
  'october-23',
  'october-24',
  'september-22',
  'september-23',
  'september-9',
]);

/** Whether the page for this date prints or draws anything differently than it did from birthdays.json. */
export function birthdayDegreesChanged(slug: string): boolean {
  const before = ROUNDED[slug];
  if (!before) return false;
  const after = preciseBirthdayEntry(slug, before);
  // The dial draws the span from lonMin and lonMax, so any change there redraws it.
  if (after.lonMin !== before.lonMin || after.lonMax !== before.lonMax) return true;
  const shown = (e: BirthdayEntry) => [formatLongitude(e.lonMin), formatLongitude(e.lonMax), formatLongitude(e.now.lon)].join('|');
  if (shown(before) !== shown(after)) return true;
  if (!before.sign) return false;
  const decans = (e: BirthdayEntry) => { const d = decanSpan(e); return `${d.lo}-${d.hi}`; };
  return roundedMargin(before) !== boundaryMargin(after) || decans(before) !== decans(after);
}

/**
 * The "Updated" date each of these pages prints near its top, one constant
 * per page. The same value is the page's JSON-LD dateModified and its sitemap
 * lastmod (src/pages/sitemap.xml.ts), so the three never disagree. Move a
 * constant only when that page's content changes; a rebuild is not an update.
 *
 * 13 November 2026: times in five zones, the longer question lists and the
 * line on how the times are checked (Linear ZOD-180).
 *
 * 14 November 2026: the full moon and eclipse year pages print the instants
 * solved on NASA JPL Horizons, as each event's own page does (Linear ZOD-211).
 * Two printed minutes moved: the full moon of 15 October 2027 reads 13:47 UTC
 * and the eclipse of 18 July 2027 peaks at 16:02 UTC.
 *
 * 26 November 2026: the full moon year page draws the year's full Moons by
 * their distance (src/components/sky/FullMoonYearPlate.astro), on the day of
 * the daily edition it was built with.
 *
 * 28 November 2026: English birthday pages and the birthday hub move their
 * degrees and cusp tables onto JPL DE440, update the methodology attribution
 * (owner-approved 29 November 2026) and clarify minute-level cusp wording.
 *
 * 29 November 2026: the birthday pages' chart form shows a photograph of
 * birthday candles in place of the brass sundial, on the day of the daily
 * edition it was built with.
 *
 * 29 November 2026: the birthday hub shows the photograph of its share card
 * behind the headline (src/components/art/HeroArt.astro), on the day of the
 * daily edition it was built with.
 *
 * 30 November 2026: the birthday hub opens with a month and day picker and a
 * month bar, and its UTC lookup notes move below the calendar.
 *
 * 8 December 2026: the Mercury retrograde year page shares the hub's redrawn
 * share card, on the owner's picture of Mercury.
 *
 * 22 December 2026: the event pages of Moons, eclipses and retrogrades say that
 * your question is not sent until you send it. They said that nothing is, and
 * these pages' views are counted (owner-approved 22 December 2026).
 */
export const MERCURY_RETROGRADE_2027_UPDATED = '2026-12-08';
export const FULL_MOON_CALENDAR_2027_UPDATED = '2026-11-26';
export const ECLIPSES_2027_UPDATED = '2026-11-14';
export const BIRTHDAY_HUB_UPDATED = '2026-11-30';
/** The template every /birthday/{month}-{day}/ page shares. */
export const BIRTHDAY_DAY_UPDATED = '2026-11-29';

/** The line above the Guide questions, on every event page that has them (WATCH_FAMILIES, src/lib/events/watch.ts). */
export const EVENT_GUIDE_NOTE_UPDATED = '2026-12-22';

/** The JSON-LD form of a date-only constant. */
export function updatedIso(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) throw new Error(`Not a date: ${day}`);
  return `${day}T00:00:00.000Z`;
}

/** "November 13, 2026", the way the English pages print dates. */
export function updatedLabel(day: string): string {
  return new Date(updatedIso(day)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** Tool routes carry consumer navigation, without the separate collection brand. */
export function isAstrologyToolPath(path: string): boolean {
  const consumer = path.replace(/^\/(?:en|es|pt|fr|it|ru|zh-hans|zh-hant)(?=\/)/, '');
  return /^\/(?:tools|birth-chart|big-three|group-charts|chart-twins|sky-calendar|astrologer-kit|your-sky-wrapped|your-2027-sky|chart-of-the-day|moon-sign|rising-sign|compatibility|synastry|solar-return|lunar-return|saturn-return|transits|moon-phase|numerology|tarot|baby-zodiac|sun-sign|profile|today)(?:\/|$)/.test(consumer);
}

/** Profile is a personal hub; the owner keeps the collection reachable in its chrome. */
export function showsCollectionNavigation(path: string): boolean {
  const consumer = path.replace(/^\/(?:en|es|pt|fr|it|ru|zh-hans|zh-hant)(?=\/)/, '');
  return /^\/profile\/?$/.test(consumer) || !isAstrologyToolPath(path);
}

/**
 * The wing routes, where the header bar keeps its ASTROFOLIO chip beside the
 * lockup: every route whose footer carries the wing's acquisition disclosure
 * (footer-boundary.mjs), /disclosure/ included, and the developer and Fomo
 * pages. On every consumer astrology page the phone bar shows the lockup
 * alone; Astrofolio stays in the menu there, and in the footer on the pages
 * that are not tools (showsCollectionNavigation).
 */
export function showsHeaderCollectionChip(path: string): boolean {
  const consumer = path.replace(/^\/(?:en|es|pt|fr|it|ru|zh-hans|zh-hant)(?=\/)/, '');
  return /^\/(?:astrofolio|registry|terminal|sdk|thesis|archive|disclosure|developers|fomo)(?:\/|$)/.test(consumer);
}

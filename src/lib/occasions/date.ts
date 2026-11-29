/**
 * Date range and calendar-date validator for occasion cards.
 * Kept free of the astrology engine so link readers and islands stay lazy.
 */

/** The engine's reference years, as the site's other tools use them. */
export const OCCASION_MIN_YEAR = 1800;
export const OCCASION_MAX_YEAR = 2199;

export function validOccasionDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return year >= OCCASION_MIN_YEAR && year <= OCCASION_MAX_YEAR
    && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

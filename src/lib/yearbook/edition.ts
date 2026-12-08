/**
 * The 2027 almanac's fixed facts: its year, its route, its file names and the
 * calendar months it is read in. Engine-free and storage-free, so the page,
 * the island, the server handler's tests and the composer share one edition.
 */

/** The year this edition reads. A later edition changes this and its route. */
export const ALMANAC_YEAR = 2027;

/** The page, English only. */
export const ALMANAC_PATH = '/2027-yearbook/';

/** The month that is open to everyone: January. */
export const FREE_MONTH = 0;

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const MONTH_INDEXES: readonly number[] = MONTH_NAMES.map((_, index) => index);

/** The calendar files carry the same names for everyone. */
export const ALMANAC_CALENDAR_FILENAME = `zodiacs-${ALMANAC_YEAR}-almanac.ics`;
export const ALMANAC_PREVIEW_CALENDAR_FILENAME = `zodiacs-${ALMANAC_YEAR}-almanac-january.ics`;

/** "2027-01" for month 0. */
export function monthKey(month: number): string {
  if (!Number.isInteger(month) || month < 0 || month > 11) throw new RangeError('A month is 0 to 11.');
  return `${ALMANAC_YEAR}-${String(month + 1).padStart(2, '0')}`;
}

/** The first and last day of a month of the edition year, YYYY-MM-DD, both included. */
export function monthWindow(month: number): { from: string; to: string } {
  const key = monthKey(month);
  const last = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` };
}

/** The month of a YYYY-MM-DD date in the edition year, or null for any other year. */
export function monthOfDate(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-\d{2}$/u.exec(date);
  if (!match || Number(match[1]) !== ALMANAC_YEAR) return null;
  return Number(match[2]) - 1;
}

/** The Sun's sign for most of each month, whose pastel hue the month's mark wears: January is Capricorn's. */
export const MONTH_SEASON_SIGNS = [
  'capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini',
  'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius',
] as const;

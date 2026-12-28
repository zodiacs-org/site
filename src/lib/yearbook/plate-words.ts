/**
 * The Meridian Plate's words as plain strings. The plate is an island of its
 * own (src/components/yearbook/MeridianPlate.tsx), so a translated page hands
 * it its words as a prop, worked out here at build time, and the plate loads
 * no language of its own. The English page hands it nothing: the plate works
 * these out from the English words it already carries, so that page's markup
 * is what it always was.
 */
import type { AlmanacWords } from './copy';
import { MONTH_SEASON_SIGNS } from './edition';

export interface PlateWords {
  /** The bezel's label: "The twelve months of 2027". */
  months: string;
  /** The lens at rest. */
  rest: string;
  /** A month with nothing in the shared sky. */
  quiet: string;
  /** Each month's heading, January to December: "February 2027". */
  titles: string[];
  /** Each month's season: "Aquarius season". */
  seasons: string[];
  /** Each month's letter on the bezel. */
  initials: string[];
  /** Each month's short name, for the date under the plate's cursor. */
  short: string[];
  /** "{day} {month}": how the cursor's date is written. */
  cursor: string;
}

export function plateWords(W: AlmanacWords, eclipses: number, loops: number): PlateWords {
  return {
    months: W.plateMonths,
    rest: W.plateRest(eclipses, loops),
    quiet: W.chapterQuiet,
    titles: W.monthNames.map((name) => W.monthTitle(name)),
    seasons: MONTH_SEASON_SIGNS.map((sign) => W.season(sign)),
    initials: [...W.monthInitials],
    short: [...W.monthShort],
    cursor: W.cursorPattern,
  };
}

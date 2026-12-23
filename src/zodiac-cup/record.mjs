/**
 * Turns the Cup's record (public/assets/data/zodiac-cup.v1.json, written by
 * the daily job) into what the page shows. Plain JS with no browser or Node
 * calls: the browser and the release stamp (scripts/zodiac-cup-page.mjs) both
 * use it, so the table without JavaScript and the live one cannot differ.
 */
import {
  CUP_SIGNS, cupProblems, dayAfter, daysInMonth, isFinal, monthOf, standings, totalsOf,
} from '../../scripts/zodiac-cup-lib.mjs';

export const monthName = (month) =>
  new Date(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });

export const dayName = (time) =>
  new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** The day a price was read, on the visitor's own calendar, as the buy bar says it. A close belongs to a UTC day. */
export const readDay = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

const moveMonth = (month, by) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
};

/** The twelve months of the cup's year around `month`. The year runs from July to June. */
export function cupYear(month) {
  const july = moveMonth(month, -((Number(month.slice(5)) + 5) % 12));
  return Array.from({ length: 12 }, (_, k) => moveMonth(july, k));
}

/** How many wallets hold each sign and how many tokens there are, when the record has a full and dated read. */
function crowdOf(cup) {
  const { readAt, holders, supply } = cup.crowd ?? {};
  const whole = [holders, supply].every((list) => Array.isArray(list) && list.length === 12
    && list.every((n) => Number.isInteger(n) && n > 0)) && Number.isFinite(Date.parse(readAt));
  return whole ? { readAt, holders, supply, all: holders.reduce((sum, n) => sum + n, 0) } : null;
}

/** Everything the page says about the month, or null when the record cannot be trusted. */
export function readCup(cup) {
  if (cupProblems(cup).length || !cup.past.length) return null;
  const daily = cup.days.map((day) => day.points);
  const past = cup.past.map(({ month, winner, totals }) => {
    const [first, second] = [...totals].sort((a, b) => b - a);
    return { ym: month, month: monthName(month), winner, by: first - second };
  });
  const days = daysInMonth(cup.month);
  const held = past.at(-1);
  // The trophy's base carries the winners of its own cup year, newest first.
  const engraved = cupYear(held.ym);
  return {
    ym: cup.month,
    month: monthName(cup.month),
    nextMonth: monthName(monthOf(dayAfter(`${cup.month}-${days}`))),
    days,
    daily,
    scoredTo: cup.scoredTo,
    final: isFinal(cup),
    order: standings(daily),
    total: totalsOf(daily),
    closes: cup.days.at(-1)?.closes ?? cup.opening,
    crowd: crowdOf(cup),
    past,
    marks: past.filter((entry) => engraved.includes(entry.ym)).map((entry) => entry.winner).reverse(),
    year: cupYear(cup.month).map((ym) => ({ ym, month: monthName(ym) })),
    official: { ym: cup.firstOfficialMonth, name: `${monthName(cup.firstOfficialMonth)} ${cup.firstOfficialMonth.slice(0, 4)}` },
    start: past[0].month,
  };
}

export const signIndex = (slug) => CUP_SIGNS.indexOf(slug);

/** Points read as whole numbers or halves. */
export const formatPoints = (value) => (Math.round(value * 2) / 2).toLocaleString('en-US');
export const formatCount = (value) => Math.round(value).toLocaleString('en-US');

/** The rule and the day the table is counted to, in one place for every version of the page. */
export const RULE = 'Each day the signs are ranked by price move. First gets 12 points, last gets 1.';
export const countedTo = (cup) => `Counted to ${dayName(cup.scoredTo)}, day ${cup.daily.length} of ${cup.days}.`;
export const RISK = 'Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.';

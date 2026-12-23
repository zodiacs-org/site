/**
 * The Zodiac Cup's rules, plain JS with no Node imports: the daily job scores
 * with them and the Astrofolio page ranks with them, so the table a visitor
 * sees and the winner the job crowns can never follow two different rules.
 *
 * The rule. When a UTC day has ended, the twelve signs are ranked by how far
 * their price moved from the previous day's close. First takes 12 points,
 * last takes 1, and signs that tie share the points of the places they cover.
 * A sign nobody traded keeps its price. The most points at the end of the
 * calendar month wins the trophy; level on points, countback decides: most
 * days won, then most second places, and so on, then the better last day. A
 * shared place counts for every sign that shares it, so two signs level at the
 * top have both won the day.
 *
 * A day is scored once, in order, and never rewritten.
 */

export const CUP_SCHEMA = 'zodiacs.zodiac-cup.v1';

export const CUP_SIGNS = Object.freeze([
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
]);

/** Points handed out each day: 12 + 11 + ... + 1. */
export const POINTS_PER_DAY = 78;

const DAY_MS = 86_400_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const MONTH = /^\d{4}-\d{2}$/u;

export const utcDay = (time) => new Date(time).toISOString().slice(0, 10);
export const dayAfter = (day) => utcDay(Date.parse(day) + DAY_MS);
export const dayBefore = (day) => utcDay(Date.parse(day) - DAY_MS);
export const monthOf = (day) => day.slice(0, 7);
export const daysInMonth = (month) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();

const isDay = (day) => DAY.test(day ?? '') && Number.isFinite(Date.parse(day)) && utcDay(Date.parse(day)) === day;
const isPrice = (price) => Number.isFinite(price) && price > 0;
const same = (left, right) => left.length === right.length && left.every((value, i) => value === right[i]);

/** The twelve signs' points for one day, from two closes each, in sign order. */
export function scoreDay(before, after) {
  const moves = after.map((close, i) => close / before[i] - 1);
  return moves.map((move) => {
    const ahead = moves.filter((other) => other > move + 1e-9).length;
    const level = moves.filter((other) => Math.abs(other - move) <= 1e-9).length;
    return 12 - ahead - (level - 1) / 2;
  });
}

/** Points so far for each sign, in sign order, from rows of daily points. */
export function totalsOf(rows) {
  return CUP_SIGNS.map((_, i) => rows.reduce((sum, points) => sum + points[i], 0));
}

/** The place a sign took on one day, 1 to 12. Signs that tie take the same one. */
export const placeOn = (points, i) => 1 + points.filter((other) => other > points[i]).length;

/** Sign indexes from first to last: points, then countback, then the last day. */
export function standings(rows) {
  const totals = totalsOf(rows);
  // Places, not points: a shared first place pays less than 12 and is still a day won.
  const taken = CUP_SIGNS.map((_, i) => {
    const count = Array(CUP_SIGNS.length).fill(0);
    for (const points of rows) count[placeOn(points, i) - 1] += 1;
    return count;
  });
  const last = rows.at(-1) ?? [];
  return CUP_SIGNS.map((_, i) => i).sort((a, b) => {
    if (totals[a] !== totals[b]) return totals[b] - totals[a];
    for (let k = 0; k < CUP_SIGNS.length; k += 1) {
      if (taken[a][k] !== taken[b][k]) return taken[b][k] - taken[a][k];
    }
    return (last[b] ?? 0) - (last[a] ?? 0) || a - b;
  });
}

/** True from the moment a month's last day is scored until the next month's first is. */
export const isFinal = (cup) => cup.days.length === daysInMonth(cup.month);

/** The record of a finished month. */
function crown(month, days) {
  const rows = days.map((day) => day.points);
  return { month, winner: CUP_SIGNS[standings(rows)[0]], totals: totalsOf(rows) };
}

/** An empty cup that starts on the first day of `month`, given the closes of the day before. */
export function openCup({ month, opening, firstOfficialMonth }) {
  if (!MONTH.test(month)) throw new Error(`The cup starts on a calendar month, not ${month}.`);
  if (!Array.isArray(opening) || opening.length !== 12 || !opening.every(isPrice)) throw new Error(`${dayBefore(`${month}-01`)} needs a closing price for all twelve signs.`);
  return {
    schema: CUP_SCHEMA,
    firstOfficialMonth,
    signs: [...CUP_SIGNS],
    scoredTo: dayBefore(`${month}-01`),
    month,
    opening: [...opening],
    days: [],
    past: [],
  };
}

/**
 * Returns the cup with one more finished day in it; the cup passed in is left
 * alone. Days go in strictly in order. The day that completes a month also
 * crowns it, and the finished table stays up until the next month's first day
 * is scored, so the table is never empty.
 */
export function addDay(cup, day, closes) {
  if (day !== dayAfter(cup.scoredTo)) {
    throw new Error(`The next day to score is ${dayAfter(cup.scoredTo)}, not ${day}.`);
  }
  if (!Array.isArray(closes) || closes.length !== 12 || !closes.every(isPrice)) {
    throw new Error(`${day} needs a closing price for all twelve signs.`);
  }
  const next = { ...cup, scoredTo: day, days: [...cup.days], past: [...cup.past] };
  const before = cup.days.at(-1)?.closes ?? cup.opening;
  if (monthOf(day) !== cup.month) {
    if (cup.past.at(-1)?.month !== cup.month) throw new Error(`${cup.month} was never finished.`);
    next.month = monthOf(day);
    next.opening = [...before];
    next.days = [];
  }
  next.days.push({ date: day, closes: [...closes], points: scoreDay(before, closes) });
  if (isFinal(next)) next.past.push(crown(next.month, next.days));
  return next;
}

/**
 * Checks a whole record against its own prices and the rule, and returns what
 * is wrong with it (an empty list when nothing is). The job refuses to build
 * on or publish a record that fails, and the page falls back to the one it
 * was built with.
 */
export function cupProblems(cup) {
  if (!cup || typeof cup !== 'object' || cup.schema !== CUP_SCHEMA) return ['it is not a Zodiac Cup v1 record'];
  const problems = [];
  if (!Array.isArray(cup.signs) || !same(cup.signs, CUP_SIGNS)) problems.push('the signs are not the twelve in zodiac order');
  if (!MONTH.test(cup.month ?? '')) problems.push('the month is not readable');
  if (!MONTH.test(cup.firstOfficialMonth ?? '')) problems.push('the first official month is not readable');
  if (!isDay(cup.scoredTo)) problems.push('the last scored day is not readable');
  if (!Array.isArray(cup.opening) || cup.opening.length !== 12 || !cup.opening.every(isPrice)) problems.push('the opening prices are not readable');
  if (!Array.isArray(cup.days) || !cup.days.length || !Array.isArray(cup.past)) problems.push('there are no scored days');
  if (problems.length) return problems;

  let before = cup.opening;
  let date = `${cup.month}-01`;
  for (const day of cup.days) {
    if (day?.date !== date) return [`${date} is missing or out of order`];
    if (!Array.isArray(day.closes) || day.closes.length !== 12 || !day.closes.every(isPrice)) return [`${date} has an unreadable price`];
    if (!Array.isArray(day.points) || !same(day.points, scoreDay(before, day.closes))) return [`the points for ${date} do not follow from its prices`];
    before = day.closes;
    date = dayAfter(date);
  }
  if (cup.scoredTo !== dayBefore(date) || monthOf(cup.scoredTo) !== cup.month) return ['the last scored day does not match the days in the table'];

  let month = null;
  for (const past of cup.past) {
    if (!MONTH.test(past?.month ?? '') || (month && past.month !== monthOf(dayAfter(`${month}-${daysInMonth(month)}`)))) return [`the month after ${month ?? 'the start'} is missing or out of order`];
    month = past.month;
    if (!Array.isArray(past.totals) || past.totals.length !== 12 || past.totals.reduce((a, b) => a + b, 0) !== POINTS_PER_DAY * daysInMonth(month)) return [`the points for ${month} do not add up`];
    if (!CUP_SIGNS.includes(past.winner) || past.totals[CUP_SIGNS.indexOf(past.winner)] !== Math.max(...past.totals)) return [`the winner of ${month} did not have the most points`];
  }
  const expected = isFinal(cup) ? cup.month : monthOf(dayBefore(`${cup.month}-01`));
  if (month && month !== expected) return [`the newest finished month is ${month}, not ${expected}`];
  if (isFinal(cup) && JSON.stringify(cup.past.at(-1)) !== JSON.stringify(crown(cup.month, cup.days))) return [`${cup.month} was crowned wrongly`];
  return [];
}

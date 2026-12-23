import { placeOn } from '../../scripts/zodiac-cup-lib.mjs';
import { formatPoints } from './record.mjs';
import { SIGNS } from './signs.mjs';

const NTH = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
const nth = (n) => NTH[n].toLowerCase();
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const halfOr = (gap) => (gap === 0.5 ? 'half a point' : gap === 1 ? 'one point' : `${formatPoints(gap)} points`);
export const placeOf = placeOn;
export const placeWord = (cup, i) => nth(cup.final ? cup.order.indexOf(i) + 1 : placeOf(cup.total, i));

/** Each sign's rival is the one straight across the wheel. */
export const rivalOf = (i) => (i + 6) % 12;

/**
 * One true thing a sign's holders can be proud of this month: whichever of
 * these the sign ranks highest in. Signs that tie share the lower place, so
 * nobody is called the best at something two signs did.
 */
export function boast(cup, i, caps) {
  const { daily, total, month, final, order, crowd } = cup;
  const played = daily.length;
  const sum = (rows, k) => rows.reduce((points, day) => points + day[k], 0);
  const each = (count) => SIGNS.map((_, k) => count(k));
  const wins = each((k) => daily.filter((day) => placeOf(day, k) === 1).length);
  const podium = each((k) => daily.filter((day) => placeOf(day, k) <= 3).length);
  const late = each((k) => sum(daily.slice(-7), k));
  const week = each((k) => Math.max(...daily.map((_, day) => (day < 6 ? 0 : sum(daily.slice(day - 6, day + 1), k)))));

  const level = total.filter((points) => points === total[i]).length > 1;
  const place = placeOf(total, i);
  const days = many(played, 'day');
  const standing = () => {
    if (place > 1) return `${NTH[place]} in ${month}, ${halfOr(Math.max(...total) - total[i])} off the ${final ? 'win' : 'lead'}.`;
    if (final && i === order[0]) return `Won ${month}.`;
    return level ? `Level at the top of ${month} after ${days}.` : `Leading ${month} after ${days}.`;
  };

  const shared = (values) => values.filter((value) => value >= values[i]).length;
  const best = (first, rest) => (n) => (n === 1 ? first : rest(nth(n)));
  const claims = [[place, standing]];
  if (crowd) claims.push([shared(crowd.holders), best('The biggest crowd of all twelve.', (n) => `The ${n} biggest crowd of the twelve.`)]);
  if (caps?.every((cap) => cap > 0)) claims.push([shared(caps), best('The most valuable of the twelve.', (n) => `The ${n} most valuable of the twelve.`)]);
  if (played > 7) claims.push([shared(late), best('The best last seven days of anyone.', (n) => `The ${n} best last seven days.`)]);
  if (played > 2) {
    const times = wins[i] === 1 ? 'once' : wins[i] === 2 ? 'twice' : `${wins[i]} times`;
    claims.push([shared(wins), (n) => (n === 1 ? `More days won than anyone this month: ${wins[i]}.` : `Won the day ${times} this month.`)]);
    claims.push([shared(podium), (n) => `${many(podium[i], 'day')} in the top three this month${n === 1 ? ', the most of anyone' : ''}.`]);
  }
  if (played > 7) claims.push([shared(week), best('The best week anyone has had this month.', (n) => `The ${n} best week anyone has had this month.`)]);
  const [rank, say] = claims.sort((a, b) => a[0] - b[0])[0];

  const rival = rivalOf(i);
  const beat = daily.filter((day) => day[i] > day[rival]).length;
  if (rank > 3 && played > 2 && beat > played / 2) return `Beat ${SIGNS[rival].name} on ${beat} of ${played} days.`;
  return say(rank);
}

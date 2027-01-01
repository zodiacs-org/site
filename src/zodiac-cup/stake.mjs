import { placeOn } from '../../scripts/zodiac-cup-lib.mjs';
import { dayName, formatPoints } from './record.mjs';
import { SIGNS } from './signs.mjs';

export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const halfOr = (gap) => (gap === 0.5 ? 'half a point' : gap === 1 ? 'one point' : `${formatPoints(gap)} points`);
export const placeOf = placeOn;

/**
 * Where the race for the trophy stands, dated by the last day in the table.
 * Points arrive some hours after a day ends, so it counts the days still to
 * be scored and never says how many are left on the calendar. The clock only
 * decides whether the month is over.
 */
export function stake(cup, now = Date.now()) {
  const [first, second] = cup.order;
  const gap = cup.total[first] - cup.total[second];
  const chaser = SIGNS[second].name;
  if (cup.final) {
    const finish = gap
      ? `${chaser} finished ${halfOr(gap)} behind.`
      : `${chaser} finished level on points, so the better single days decided it.`;
    return `${finish} ${cup.nextMonth} starts with every sign on zero.`;
  }
  const left = cup.days - cup.daily.length;
  if (now >= Date.parse(`${cup.ym}-${cup.days}`) + 86_400_000) {
    return `The last ${left === 1 ? 'day' : 'days'} of ${cup.month} ${left === 1 ? 'is' : 'are'} still being counted.`;
  }
  const race = gap === 0
    ? 'nothing separates them'
    // Eleven points is the most a sign can gain on another in a day.
    : gap > 11 * left
      ? `nobody can catch ${SIGNS[first].name}`
      : `${chaser} is ${gap <= 12 ? 'only ' : ''}${halfOr(gap)} behind ${SIGNS[first].name}`;
  return `After ${dayName(cup.scoredTo)}, ${race}, with ${many(left, 'day')} still to be scored.`;
}

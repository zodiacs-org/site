import { $ } from './dom.mjs';
import { halfOr, many } from './boast.mjs';
import { formatPoints } from './record.mjs';
import { MEDIA, SIGNS } from './signs.mjs';
import { icon } from './table.mjs';

const DAY = 86_400_000;
const bySlug = (slug) => SIGNS.find((sign) => sign.slug === slug);

/** The trophy: who holds it, who is about to take it, and one place for each month of the cup's year. */
export function mountTrophy(root, { cup }) {
  const held = cup.past.at(-1);
  const holder = bySlug(held.winner);
  const [first, second] = cup.order.map((i) => SIGNS[i]);
  const gap = cup.total[first.i] - cup.total[second.i];
  const left = cup.days - cup.daily.length;
  // Scores arrive a day after they are made; past that the month is over whatever the table says.
  const counting = !cup.final && Date.now() >= Date.parse(cup.scoredTo) + (left + 2) * DAY;

  // The base carries this cup year's winners, the newest in front. Only the sides that face you are drawn.
  const sides = [[0, 0], [1, -1], [2, -2], [10, 2], [11, 1]].filter(([k]) => cup.marks[k]);
  $('.cupic', root).innerHTML = `<img src="${MEDIA}trophy/${holder.slug}.webp" width="640" height="800" loading="lazy" decoding="async" alt="The trophy: the ${holder.name} symbol in coloured glass inside a silver ring, on a black base marked with the winners">${
    sides.map(([k, side]) => `<img class="mark" data-side="${side}" src="${MEDIA}trophy/side-${cup.marks[k]}.webp" width="384" height="272" loading="lazy" decoding="async" alt="">`).join('')}`;

  const heading = () => {
    if (cup.final) return `${holder.name} wins ${cup.month} and ${cup.past.at(-2)?.winner === held.winner ? 'keeps' : 'takes'} the trophy.`;
    if (gap === 0) return `${holder.name} holds the trophy. ${first.name} and ${second.name} are level at the top.`;
    if (first === holder) return `${holder.name} holds the trophy and leads again.`;
    return `${holder.name} holds the trophy. ${first.name} is coming for it.`;
  };
  const stake = () => {
    if (cup.final) {
      const finish = gap
        ? `${second.name} finished ${halfOr(gap)} behind.`
        : `${second.name} finished level on points, so the better single days decided it.`;
      return `${finish} ${cup.nextMonth} starts with every sign on zero.`;
    }
    if (counting) return `The last days of ${cup.month} are still being counted.`;
    const race = gap === 0
      ? 'and nothing between them'
      // Eleven points is the most a sign can gain on another in a day.
      : gap > 11 * left
        ? `and nobody can catch ${first.name} now`
        : `and ${second.name} is ${gap <= 12 ? 'only ' : ''}${halfOr(gap)} behind`;
    return `${many(left, 'day')} left in ${cup.month}, ${race}.`;
  };
  $('.holds', root).textContent = heading();
  $('.stake', root).textContent = `${stake()} The winner’s symbol goes into the glass, and onto the base.`;

  $('.past', root).innerHTML = cup.year.map(({ ym, month }) => {
    const won = cup.past.find((entry) => entry.ym === ym);
    const now = !won && ym === cup.ym;
    const sign = won ? bySlug(won.winner) : now ? first : null;
    const by = won ? (won.by ? `by ${formatPoints(won.by)}` : 'on best days') : gap ? 'leads' : 'level';
    return `<li class="${won ? '' : now ? 'current' : 'empty'}"${now ? ` style="--h:${sign.hue}"` : ''}><span class="mo">${month}</span>${
      sign ? `${icon(sign, 40, 128)}<b>${sign.name}</b><span class="by">${by}</span>` : '<i></i><span class="vh">Not played yet</span>'}</li>`;
  }).join('');
}

/** What is official, what a place in the table means, and where every number comes from. */
export function sources(cup) {
  return [
    cup.year[0].ym < cup.official.ym && `The first official month is ${cup.official.name}. Everything before it is worked out from the price record, as if the cup had started in ${cup.start}.`,
    'A place in the table says nothing about what a price will do next.',
    'Points come from daily closing prices on GeckoTerminal. Prices, market cap and buys come from DexScreener.',
    cup.crowd && 'Wallet counts and token supply come from Jupiter, once a day.',
  ].filter(Boolean).join(' ');
}

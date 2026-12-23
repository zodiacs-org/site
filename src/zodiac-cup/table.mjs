import { $, $$, calm } from './dom.mjs';
import { RULE, countedTo, dayName, formatCount, formatPoints } from './record.mjs';
import { placeOf } from './boast.mjs';
import { SIGNS } from './signs.mjs';

const EASE = 'cubic-bezier(.23,1,.32,1)';
const MARKET = '<a class="link" href="/terminal/?rank=marketCap">View full market</a>';
const clock = (time) => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const icon = (sign, size, file = 48) =>
  `<img src="/assets/zodiac-icons/${file}/${sign.slug}.webp" alt="" width="${size}" height="${size}" decoding="async">`;

/** Pass `null` for a number that is not known; it is never shown as zero. */
export const movement = (percent) =>
  (percent === null ? '' : `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent).toFixed(1)}%`);

/** The month's table, and the same twelve ranked by market cap, buys and wallets. */
export function mountTable(root, { cup, quotes, onPick }) {
  const rows = $('.rows', root);
  const note = $('.note', root);
  const next = $('.next', root);
  const tabs = $('.tabs', root);
  const wide = matchMedia('(min-width: 1280px)');
  const played = cup.daily.length;
  const upTo = (day) => SIGNS.map((_, i) => cup.daily.slice(0, day).reduce((sum, points) => sum + points[i], 0));

  let mode = 'month';
  let shown = played;
  let timer = 0;
  let mine = null;

  const reading = () => {
    const market = quotes.market();
    if (market.waiting) return 'Reading the market.';
    if (!market.at) return mode === 'buys' ? 'Live numbers did not arrive. The page keeps trying.' : `At the close on ${dayName(cup.scoredTo)}.`;
    return market.stale ? `Last read at ${clock(market.at)}.` : `Live, read at ${clock(market.at)}.`;
  };

  const gaps = () => Boolean(quotes.market().at) && SIGNS.some((_, i) => quotes.of(i).closed);

  const MODES = {
    month: {
      tab: cup.month,
      values: () => (shown < played ? upTo(shown) : cup.total),
      format: formatPoints,
      aside: (i) => (shown ? `+${formatPoints(cup.daily[shown - 1][i])}` : ''),
      note: () => {
        if (shown < played) return `${cup.month}, day ${shown}.`;
        return [
          cup.final && `The final table for ${cup.month}.`,
          RULE,
          wide.matches && 'Grey is the last day’s score.',
          !cup.final && countedTo(cup),
        ].filter(Boolean).join(' ');
      },
      next: played > 2 ? '<button class="link" id="cup-replay" type="button">Replay the month</button>' : '',
    },
    cap: {
      tab: 'Market cap',
      values: () => SIGNS.map((_, i) => quotes.of(i).cap),
      format: (value) => `$${formatCount(value)}`,
      aside: (i) => movement(quotes.of(i).change),
      note: () => `What all of each token is worth.${wide.matches ? ' Grey is the 24-hour price change.' : ''} ${reading()}${gaps() ? ` A sign with no trade in a day keeps its close from ${dayName(cup.scoredTo)}.` : ''} <a href="/registry/technical/#market-transparency">How ranking works</a>`,
      next: MARKET,
    },
    buys: {
      tab: 'Buys',
      values: () => SIGNS.map((_, i) => quotes.of(i).buys),
      format: formatCount,
      aside: () => '',
      // A sign missing from a read that arrived had no buys; without a read nobody knows.
      missing: () => (quotes.market().at ? 'none seen' : 'not read'),
      note: () => `Purchases in the last 24 hours in each token’s main market. ${reading()}`,
      next: MARKET,
    },
  };
  if (cup.crowd) {
    MODES.holders = {
      tab: 'Holders',
      values: () => cup.crowd.holders,
      format: formatCount,
      aside: () => '',
      note: () => `Wallets holding each sign. This is what fills the stands. Counted on ${dayName(cup.crowd.readAt)}.`,
      next: MARKET,
    };
  }

  tabs.innerHTML = Object.entries(MODES).map(([key, { tab }]) =>
    `<button type="button" role="tab" id="cup-tab-${key}" aria-controls="cup-panel" data-mode="${key}">${tab}</button>`).join('');
  rows.innerHTML = SIGNS.map((sign, i) => `<li data-i="${i}" style="--h:${sign.hue}"><button type="button"><span class="r"></span>${icon(sign, 26)}<b>${sign.name}</b><span class="bar"><i></i></span><span class="val"></span><span class="day"></span></button></li>`).join('');
  const items = $$('li', rows);
  let sequence = SIGNS.map((_, i) => i);

  // Signs without a number stay at the foot, in zodiac order.
  const inOrder = (values) => (values === cup.total
    ? cup.order
    : SIGNS.map((_, i) => i).sort((a, b) => (values[b] ?? -1) - (values[a] ?? -1) || a - b));

  function draw(duration = 440) {
    const view = MODES[mode];
    const values = view.values();
    const order = inOrder(values);
    const top = Math.max(...values.map((value) => value ?? 0)) || 1;
    const known = values.map((value) => value ?? -1);
    const before = new Map(items.map((item) => [item, item.offsetTop]));

    for (const tab of $$('button', tabs)) {
      const on = tab.dataset.mode === mode;
      tab.setAttribute('aria-selected', on);
      tab.tabIndex = on ? 0 : -1;
    }
    $('#cup-panel', root).setAttribute('aria-labelledby', `cup-tab-${mode}`);
    note.innerHTML = view.note();
    if (next.dataset.mode !== mode) {
      next.dataset.mode = mode;
      next.innerHTML = view.next;
      const button = $('#cup-replay', next);
      if (button) button.onclick = replay;
    }
    if (order.join() !== sequence.join()) {
      rows.append(...order.map((i) => items[i]));
      sequence = order;
    }
    items.forEach((item, i) => {
      const value = values[i];
      $('.r', item).textContent = value === null ? '' : placeOf(known, i);
      $('.val', item).textContent = value === null ? view.missing?.() ?? 'not read' : view.format(value);
      $('.day', item).textContent = value === null ? '' : view.aside(i);
      item.style.setProperty('--w', `${((value ?? 0) / top) * 100}%`);
      item.classList.toggle('unread', value === null);
      item.classList.toggle('mine', i === mine);
      const moved = before.get(item) - item.offsetTop;
      if (moved && duration && !calm()) {
        item.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration, easing: EASE });
      }
    });
  }

  function stop() {
    clearInterval(timer);
    timer = 0;
    shown = played;
    const button = $('#cup-replay', next);
    if (button) button.textContent = 'Replay the month';
  }

  function replay() {
    if (timer) {
      stop();
      draw();
      return;
    }
    shown = 0;
    $('#cup-replay', next).textContent = 'Stop';
    draw(0);
    timer = setInterval(() => {
      shown += 1;
      if (shown >= played) stop();
      draw(260);
    }, 330);
  }

  const choose = (key) => {
    stop();
    mode = key;
    draw();
  };
  $$('button', tabs).forEach((tab, k, all) => {
    tab.onclick = () => choose(tab.dataset.mode);
    tab.onkeydown = (event) => {
      const to = { ArrowRight: (k + 1) % all.length, ArrowLeft: (k + all.length - 1) % all.length, Home: 0, End: all.length - 1 }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      all[to].focus();
      choose(all[to].dataset.mode);
    };
  });
  items.forEach((item, i) => { $('button', item).onclick = () => onPick(i); });

  draw(0);
  return {
    /** New prices, or another sign: redraw in place unless the month is being replayed. */
    refresh(sign = mine) {
      const changed = sign !== mine;
      mine = sign;
      if (!timer && (changed || mode !== 'month')) draw(changed ? 0 : 440);
    },
    destroy: () => clearInterval(timer),
  };
}

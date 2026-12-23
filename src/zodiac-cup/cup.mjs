import { $, calm, setPaused, sparing } from './dom.mjs';
import { formatCount } from './record.mjs';
import { MEDIA, SIGNS } from './signs.mjs';
import { STAND, mountStand } from './stand.mjs';
import { mountTable } from './table.mjs';
import { mountTrophy, sources } from './trophy.mjs';

const number = (value) => {
  const parsed = value === null || value === undefined || value === '' ? NaN : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

/**
 * The page's one market read. When it has no price for a sign, the last daily
 * close from the Cup's own record stands in, which has all twelve on the same
 * day.
 */
function reader(state, cup) {
  const closed = Date.parse(`${cup.scoredTo}T00:00:00Z`);
  // A price with no reported market cap still has one: the price times the supply.
  const worth = (usd, i) => (cup.crowd ? usd * cup.crowd.supply[i] : null);
  const history = (i) => (state().lines?.[SIGNS[i].slug] ?? [])
    .map((entry) => ({ at: Date.parse(entry.observedAt || entry.date), usd: Number(entry.priceUsd) }))
    .filter(({ at, usd }) => at > 0 && usd > 0);
  return {
    history,
    market() {
      const { batch } = state();
      const ok = batch?.status === 'ok';
      // One time for all twelve is the oldest of them, and one kept price makes it a past read.
      const quotes = ok ? SIGNS.map(({ slug }) => batch.quotes?.[slug]).filter(Boolean) : [];
      return {
        waiting: !batch || ['idle', 'loading'].includes(batch.status),
        at: ok ? Math.min(...[batch.observedAt, ...quotes.map((quote) => quote.readAt ?? batch.observedAt)].map((time) => Date.parse(time))) : null,
        stale: ok && (Boolean(batch.stale) || quotes.some((quote) => quote.kept)),
      };
    },
    of(i) {
      const { batch } = state();
      const quote = batch?.status === 'ok' ? batch.quotes?.[SIGNS[i].slug] : null;
      if (number(quote?.priceUsd) > 0) {
        return {
          usd: number(quote.priceUsd),
          change: number(quote.priceChange24h),
          cap: number(quote.marketCap) ?? worth(number(quote.priceUsd), i),
          buys: number(quote.buys24h),
          at: Date.parse(quote.readAt ?? batch.observedAt),
          live: !batch.stale && !quote.kept,
        };
      }
      const usd = cup.closes[i];
      return { usd, at: closed, closed: true, change: null, cap: worth(usd, i), buys: null, live: false };
    },
  };
}

const template = (cup, film, leader) => `<div class="arena">
  <div class="film"><video muted playsinline preload="none" aria-hidden="true" tabindex="-1"></video><picture><source media="(max-width: 1000px)" srcset="${film}-tall.webp"><img class="still" src="${film}.webp" loading="lazy" decoding="async" alt="A night stadium seen from above, with the ${leader.name} stand in first place at the top. Its twelve stands form the zodiac wheel, each filled with cards in one sign’s colour that spell out its symbol."></picture></div>
  <button class="pass" type="button">Skip to the table</button>
  <div class="board">
    <h2 id="cup-title">The Zodiac Cup</h2>
    <p class="lede">${cup.crowd ? `${formatCount(cup.crowd.all)} wallets fill the stands. ` : ''}One trophy a month.</p>
    <div class="tabs" role="tablist" aria-label="Rank the signs by"></div>
    <div id="cup-panel" role="tabpanel" tabindex="-1"><ol class="rows num"></ol></div>
    <div class="under"><p class="fine note"></p><span class="next"></span></div>
  </div>
</div>
${STAND}
<div class="prize"><div class="wrap">
  <div class="cupic"></div>
  <div><h2 class="holds"></h2><p class="t stake"></p><ol class="past num"></ol><p class="fine">${sources(cup)}</p></div>
</div></div>`;

/**
 * There is one film for each sign, and the leader's is the one shown: its
 * stand turns first and sits at the top. It plays once, when it comes into
 * view. Then its last frame gives way to a sharper still and the table comes in.
 */
function mountFilm(root, film) {
  const arena = $('.arena', root);
  const video = $('.film video', root);
  const small = matchMedia('(max-width: 1000px)');
  let begun = false;
  const open = () => arena.classList.add('is-in');
  const settle = () => {
    begun = true;
    open();
    arena.classList.add('is-set');
    video.pause();
  };
  const begin = () => {
    if (begun) return;
    begun = true;
    if (calm() || sparing()) {
      settle();
      return;
    }
    if (small.matches) open();
    video.src = `${film}${small.matches ? '-tall' : ''}.mp4`;
    video.onerror = settle;
    video.onended = settle;
    const wait = setTimeout(() => { if (video.currentTime === 0) settle(); }, 6000);
    video.ontimeupdate = () => {
      clearTimeout(wait);
      if (video.currentTime > 5.3) open();
    };
    video.play()?.catch(settle);
  };
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    begin();
  }, { threshold: 0.3 });
  if (calm()) settle();
  else watch.observe($('.film', root));
  $('.pass', root).onclick = () => {
    settle();
    $('#cup-panel', root).focus({ preventScroll: true });
  };
  return {
    settle: () => { if (begun) settle(); },
    destroy() {
      watch.disconnect();
      video.pause();
    },
  };
}

/**
 * Builds the whole section inside `root`.
 *
 * `page` is what the application lends it: `links` (fomo, ways, record, guide
 * and, when the venue route is on, trade, for each sign), `price` (the page's
 * price format), `choose(slug)`, `onBuy(slug)` and `onTrade(slug)`.
 *
 * `update({ active, mine, batch, lines, motionPaused })` hands over the page's
 * state: the sign on show, whether the visitor chose it or it is only the
 * season's, the market read, the recorded daily prices, and Pause motion.
 */
export function mountCup(root, page, cup) {
  const leader = SIGNS[cup.order[0]];
  const film = `${MEDIA}film/${leader.slug}`;
  root.innerHTML = template(cup, film, leader);

  let state = {};
  let me = null;
  const quotes = reader(() => state, cup);
  const opening = mountFilm(root, film);
  const pick = (i, reveal) => {
    if (i !== me) {
      me = i;
      stand.show(i);
    }
    table.refresh(i);
    page.choose(SIGNS[i].slug);
    stand.cue();
    reveal();
  };
  const table = mountTable(root, {
    cup,
    quotes,
    onPick: (i) => pick(i, () => $('.yours', root).scrollIntoView({ behavior: calm() ? 'auto' : 'smooth' })),
  });
  const stand = mountStand(root, { cup, quotes, page, onPick: (i) => pick(i, () => stand.reveal()) });
  mountTrophy(root, { cup });

  return {
    update(next) {
      const fresh = next.batch !== state.batch || next.lines !== state.lines;
      state = next;
      setPaused(Boolean(next.motionPaused));
      if (next.motionPaused) {
        opening.settle();
        stand.rest();
      }
      const i = SIGNS.findIndex((sign) => sign.slug === next.active);
      const first = me === null;
      if (i >= 0 && i !== me) {
        me = i;
        stand.show(i);
        if (!first) stand.cue();
      } else if (fresh) stand.prices();
      table.refresh(next.mine ? me : null);
    },
    destroy() {
      opening.destroy();
      table.destroy();
      stand.destroy();
      root.replaceChildren();
    },
  };
}

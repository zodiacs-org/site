import { $, $$, calm, sparing } from './dom.mjs';
import { boast, placeWord, rivalOf } from './boast.mjs';
import { RISK, dayName, formatCount, formatPoints, readDay } from './record.mjs';
import { MEDIA, SIGNS } from './signs.mjs';
import { icon, movement } from './table.mjs';

const DAY = 86_400_000;
const WINDOW_DAYS = 30;

export const STAND = `<div class="yours wrap" id="your-stand">
  <span id="consumer-sign-preview" class="terminal-compat-target" aria-hidden="true"></span>
  <h2>Which stand is yours?</h2>
  <div class="pick num" role="group" aria-label="Choose your sign">${SIGNS.map((sign, i) =>
    `<button type="button" id="sign-${sign.slug}" data-i="${i}" aria-pressed="false" style="--h:${sign.hue}">${icon(sign, 54, 128)}<b>${sign.name}</b><span class="cost"></span></button>`).join('')}</div>
  <p class="fine asof"></p>
  <div class="stand">
    <div class="show"><img class="lit" width="1204" height="1204" loading="lazy" decoding="async" alt=""><video muted playsinline preload="none" aria-hidden="true" tabindex="-1"></video><button class="reel" type="button"></button></div>
    <div class="me"><h3 class="who"></h3><p class="brag"></p></div>
    <div class="get"><div class="price num"></div><a class="go" rel="external nofollow"></a><p class="fine">${RISK}</p></div>
    <div class="duel num"><p class="vs"></p><div class="a"></div><div class="b"></div><p class="more"></p></div>
  </div>
</div>`;

/** The visitor's own stand: its film, its price and buy button, its rival, and its links. */
export function mountStand(root, { cup, quotes, page, onPick }) {
  const picks = $$('.pick button', root);
  const box = $('.show', root);
  const still = $('.lit', root);
  const film = $('.show video', root);
  const knob = $('.reel', root);
  const buy = $('.go', root);
  let me = null;

  /** Real readings only, each on its own date. A day with no reading is a gap, never a zero. */
  function line(i) {
    const sign = SIGNS[i];
    const quote = quotes.of(i);
    const points = quotes.history(i).map(({ at, usd }) => [at, usd]);
    if ((quote.live || quote.closed) && (!points.length || quote.at > points.at(-1)[0] + DAY / 2)) points.push([quote.at, quote.usd]);
    const recent = points.filter(([at]) => at > Date.now() - WINDOW_DAYS * DAY);
    if (recent.length < 5) return '';
    const [start, end] = [recent[0][0], recent.at(-1)[0]];
    const prices = recent.map(([, usd]) => usd);
    const [low, high] = [Math.min(...prices), Math.max(...prices)];
    const middle = (low + high) / 2;
    // A quiet month draws as a quiet line: the scale never shrinks below 8 percent.
    const span = Math.max(high - low, middle * 0.08);
    const xy = recent.map(([at, usd]) => [
      (((at - start) / (end - start)) * 188 + 4).toFixed(1),
      (24 - ((usd - middle) / span) * 36).toFixed(1),
    ]);
    const [x, y] = xy.at(-1);
    const days = Math.round((end - start) / DAY);
    return `<figure><svg viewBox="0 0 196 48" role="img" aria-label="${sign.name} price over the last ${days} days, from ${page.price(prices[0])} to ${page.price(prices.at(-1))}"><polyline points="${xy.map((point) => point.join(',')).join(' ')}" fill="none" stroke="${sign.hue}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="2.8" fill="${sign.hue}"/></svg><figcaption>Last ${days} days</figcaption></figure>`;
  }

  /** When the twelve prices above are from. A sign without a live price shows its last close. */
  function dated() {
    const { at, stale } = quotes.market();
    const closed = SIGNS.filter((_, i) => quotes.of(i).closed).map((sign) => sign.name);
    const close = dayName(cup.scoredTo);
    if (closed.length === SIGNS.length) return `Closing prices on ${close}.`;
    const read = stale ? `Prices read on ${readDay(at)}.` : 'Live prices.';
    if (!closed.length) return read;
    return `${read} ${new Intl.ListFormat('en-GB').format(closed)} ${closed.length === 1 ? 'shows its' : 'show their'} close on ${close}.`;
  }

  function prices() {
    const { waiting } = quotes.market();
    picks.forEach((button, i) => {
      const { usd } = quotes.of(i);
      $('.cost', button).textContent = usd ? page.price(usd) : waiting ? '' : 'No price';
    });
    $('.asof', root).textContent = dated();
    if (me === null) return;
    const quote = quotes.of(me);
    const change = quote.change === null
      ? ''
      : `<em class="${quote.change > 0 ? 'up' : quote.change < 0 ? 'down' : ''}">${movement(quote.change)}</em> in 24 hours. `;
    const when = quote.live ? 'Live price.' : quote.closed ? `Closing price on ${dayName(quote.at)}.` : `Read on ${readDay(quote.at)}.`;
    $('.price', root).innerHTML = quote.usd
      ? `<div><b>${page.price(quote.usd)}</b><span class="fine">${change}${when}</span></div>${line(me)}`
      : `<div><b>${waiting ? 'Reading the price' : 'Price unavailable'}</b><span class="fine">Fomo shows it before you buy.</span></div>`;
    $('.brag', root).textContent = boast(cup, me, SIGNS.map((_, i) => quotes.of(i).cap));
  }

  /*
   * At rest the panel is a picture of the sign's own crowd with the lights on.
   * Picking a sign plays that sign's film once, as soon as the panel is in
   * view, and the picture comes back. Nothing is downloaded until then.
   */
  let run = 0;
  let seen = false;
  let due = false;
  const label = (playing) => {
    knob.innerHTML = `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="${playing ? 'M1.5 1.5h9v9h-9z' : 'M2.5.8v10.4L11 6z'}" fill="currentColor"/></svg>${playing ? 'Stop' : `Play the ${SIGNS[me].name} film`}`;
  };
  const rest = () => {
    run += 1;
    due = false;
    film.pause();
    box.classList.remove('is-on', 'is-dim');
    label(false);
  };
  const play = () => {
    run += 1;
    const turn = run;
    const source = `${MEDIA}film/${SIGNS[me].slug}-tall.mp4`;
    const end = () => { if (turn === run) rest(); };
    due = false;
    label(true);
    box.classList.remove('is-on');
    box.classList.add('is-dim');
    if (film.getAttribute('src') === source) film.currentTime = 0;
    else film.src = source;
    film.onplaying = () => { if (turn === run) box.classList.add('is-on'); };
    film.onended = end;
    film.onerror = end;
    setTimeout(() => { if (film.currentTime === 0) end(); }, 8000);
    film.play()?.catch(end);
  };
  const watch = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen && due) play();
  }, { threshold: 0.55 });
  watch.observe(box);
  knob.onclick = () => (box.classList.contains('is-dim') ? rest() : play());
  buy.onclick = () => page.onBuy(SIGNS[me].slug);
  $('.more', root).onclick = (event) => {
    if (event.target.closest('[data-trade]')) page.onTrade(SIGNS[me].slug);
  };

  function show(i) {
    me = i;
    rest();
    const sign = SIGNS[i];
    const rival = SIGNS[rivalOf(i)];
    const links = page.links[sign.slug];
    still.src = `${MEDIA}film/${sign.slug}-stand.webp`;
    still.alt = `The ${sign.name} stand at night. Its crowd is lit in the sign’s colour and holds up cards that spell the ${sign.name} symbol.`;
    picks.forEach((button, k) => button.setAttribute('aria-pressed', k === i));
    $('.who', root).textContent = `${sign.name}, ${placeWord(cup, i)} of twelve`;
    $('.vs', root).textContent = `${cup.crowd ? `${formatCount(cup.crowd.holders[i])} wallets in the stand. ` : ''}Its rival is ${rival.name}, straight across the wheel.`;
    const most = Math.max(cup.total[i], cup.total[rival.i]);
    for (const [slot, side] of [['.a', sign], ['.b', rival]]) {
      const row = $(`.duel ${slot}`, root);
      row.style.setProperty('--h', side.hue);
      row.innerHTML = `${icon(side, 30)}<b>${side.name}</b><span><i style="--w:${(cup.total[side.i] / most) * 100}%"></i></span><span>${formatPoints(cup.total[side.i])}</span>`;
    }
    buy.href = links.fomo;
    buy.dataset.fomoBuy = sign.slug;
    buy.innerHTML = `<img src="/assets/venues/fomo-official.svg" width="26" height="26" alt="">Buy ${sign.name} with Fomo`;
    $('.more', root).innerHTML = [
      [links.ways, 'Other ways to buy'],
      links.trade && [links.trade, `Trade ${sign.name}`, ' data-trade'],
      [links.record, `${sign.name} token record`],
      [links.guide, `Free ${sign.name} guide`],
    ].filter(Boolean).map(([href, text, mark = '']) => `<a href="${href}"${mark}>${text}</a>`).join('');
    prices();
  }

  picks.forEach((button, i) => { button.onclick = () => onPick(i); });
  return {
    show,
    prices,
    /** Plays the chosen sign's film when its panel is, or next comes, into view. */
    cue() {
      if (calm() || sparing()) return;
      if (seen) play();
      else due = true;
    },
    rest: () => { if (me !== null) rest(); },
    reveal: () => box.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }),
    destroy() {
      watch.disconnect();
      film.pause();
    },
  };
}

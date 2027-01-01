import { $, $$, CLOSED, MORE, PHONE, STEPS, STORES, TWELVE, WHO, buy, figure, glyph, mount, opening, owns, sky, still } from './shared.mjs';

const STEP = 30;
let at = opening();
let angle = -at * STEP;
let frame = 0;
let words = 0;

const root = await mount('ring', `
  <section class="stage" aria-label="The twelve cards, in a ring" aria-roledescription="carousel">
    <div class="ring" tabindex="0" role="group" aria-label="Spin with the left and right arrow keys, turn a card with Enter">
      <div class="ring__axis">${TWELVE.map((sign, i) => `
        <div class="slot" style="--h:${sign.hue};--a:${i * STEP}deg"><button class="tile" type="button" tabindex="-1" data-at="${i}" aria-expanded="false" aria-label="${sign.name}">
          <span class="tile__front"><img src="${figure(sign)}" alt="" draggable="false"><span>${sign.name}</span></span>
          <span class="tile__back"><span class="tile__mark">${glyph(sign)}</span><span class="tile__read"><span class="tile__sky"></span><span class="tile__story">${sign.story}</span><span class="tile__star">${sign.star.name}, ${sign.star.away}</span></span></span>
        </button></div>`).join('')}</div>
    </div>
    <button class="arrow arrow--back" type="button" aria-label="Previous sign"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button class="arrow arrow--on" type="button" aria-label="Next sign"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    <div class="stage__words" aria-live="polite"></div>
  </section>
  <section class="play" aria-labelledby="play-title"><header class="rise"><h2 id="play-title">Then they play each other.</h2><p>Every month the twelve signs meet in the Zodiac Cup. The points come from how each token’s price moves. This table is counted to ${CLOSED}.</p></header><div class="cup-wrap"><div class="cup" id="cup-root"></div></div></section>
  <section data-buying class="take" aria-labelledby="take-title"><h2 class="rise" id="take-title">How to get yours.</h2><div class="take__grid rise"><ol></ol>${PHONE}<div class="take__side"><p class="take__buy"></p>${STORES}<p class="o-risk"></p></div></div></section>
  <section class="end rise"><p>${WHO}</p>${MORE}</section>
`, { cupAt: '#cup-root', onCup: (i) => go(i) });

const axis = $('.ring__axis', root);
const ring = $('.ring', root);
const tiles = $$('.tile', root);
const slots = $$('.slot', root);

function paint() {
  axis.style.transform = `translateZ(calc(var(--r) * -1)) rotateX(-5deg) rotateY(${angle}deg)`;
  slots.forEach((slot, i) => {
    const facing = Math.cos(((i * STEP + angle) * Math.PI) / 180);
    slot.style.setProperty('--dim', String(Math.min(1, 0.16 + 0.84 * Math.max(0, (facing + 1) / 2) ** 1.6)));
  });
}

function say() {
  const sign = TWELVE[at];
  root.style.setProperty('--h', sign.hue);
  $('.stage__words', root).innerHTML = `<h2>${sign.pride}</h2><p class="stage__act">${buy(sign)}<button type="button" class="over">Turn the card over</button></p><p class="o-risk">${owns(sign)}</p>`;
  $('.take ol', root).innerHTML = STEPS(sign.name).map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('');
  $('.take__buy', root).innerHTML = buy(sign);
  $('.take .o-risk', root).textContent = owns(sign);
  tiles.forEach((tile, i) => { tile.tabIndex = i === at ? 0 : -1; tile.setAttribute('aria-hidden', String(i !== at)); });
}

function settle(to) {
  cancelAnimationFrame(frame);
  const next = ((Math.round(-to / STEP) % 12) + 12) % 12;
  if (next !== at) { close(); at = next; clearTimeout(words); words = setTimeout(say, 120); root.cup?.update({ active: TWELVE[at].slug, mine: true, batch: { status: 'error' }, motionPaused: still() }); }
  if (still()) { angle = to; paint(); return; }
  const from = angle;
  const length = Math.min(1500, 620 + Math.abs(to - from) * 5);
  let start;
  const tick = (now) => {
    start ??= now;
    const t = Math.min(1, (now - start) / length);
    angle = from + (to - from) * (1 - (1 - t) ** 4);
    paint();
    if (t < 1) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

const goal = () => Math.round(angle / STEP) * STEP;
function go(i) {
  const away = ((((-i * STEP - angle) % 360) + 540) % 360) - 180;
  settle(Math.round((angle + away) / STEP) * STEP);
}
function close() { tiles.forEach((tile) => tile.setAttribute('aria-expanded', 'false')); const button = $('.over', root); if (button) button.textContent = 'Turn the card over'; }
async function flip() {
  const tile = tiles[at];
  const open = tile.getAttribute('aria-expanded') !== 'true';
  close();
  if (!open) return;
  const box = $('.tile__sky', tile);
  box.innerHTML ||= await sky(TWELVE[at]);
  box.classList.remove('is-drawing');
  requestAnimationFrame(() => box.classList.add('is-drawing'));
  tile.setAttribute('aria-expanded', 'true');
  $('.over', root).textContent = 'Turn it back';
}

let drag = null;
ring.addEventListener('pointerdown', (event) => { if (event.button) return; cancelAnimationFrame(frame); drag = { x: event.clientX, from: angle, moved: false, last: event.clientX, at: event.timeStamp, speed: 0 }; });
addEventListener('pointermove', (event) => {
  if (!drag) return;
  const moved = event.clientX - drag.x;
  if (Math.abs(moved) > 6) { drag.moved = true; ring.classList.add('is-held'); }
  if (!drag.moved) return;
  drag.speed = (event.clientX - drag.last) / Math.max(1, event.timeStamp - drag.at);
  drag.last = event.clientX;
  drag.at = event.timeStamp;
  angle = drag.from + moved * (innerWidth < 700 ? 0.2 : 0.11);
  paint();
});
let quiet = false;
const release = () => {
  if (!drag) return;
  quiet = drag.moved;
  if (drag.moved) settle(Math.round((angle + drag.speed * 26) / STEP) * STEP); else if (angle !== goal()) settle(goal());
  drag = null;
  ring.classList.remove('is-held');
  setTimeout(() => { quiet = false; });
};
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
root.addEventListener('click', (event) => {
  if (quiet) return;
  const tile = event.target.closest('.tile');
  if (tile) { if (Number(tile.dataset.at) === at) flip(); else go(Number(tile.dataset.at)); } else if (event.target.closest('.over')) flip();
  else if (event.target.closest('.arrow--back')) go((at + 11) % 12);
  else if (event.target.closest('.arrow--on')) go((at + 1) % 12);
});
$('.stage', root).addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') go((at + 1) % 12);
  else if (event.key === 'ArrowLeft') go((at + 11) % 12);
  else if (event.key === 'Escape') close();
  else if (event.key === 'Enter' && event.target === ring) flip();
  else return;
  event.preventDefault();
});

say();
if (still()) paint();
else {
  const target = angle;
  angle += 150;
  paint();
  new IntersectionObserver((entries, watcher) => { if (entries[0].isIntersecting) { watcher.disconnect(); settle(target); } }, { threshold: 0.35 }).observe(ring);
}

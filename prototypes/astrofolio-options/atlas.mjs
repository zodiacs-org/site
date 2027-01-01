import { $, $$, CLOSED, COUNTED, MORE, STEPS, STORES, TWELVE, WHO, buy, figure, glyph, mount, opening, owns, quote, sky, still } from './shared.mjs';

let at = opening();
let busy = false;
const skies = await Promise.all(TWELVE.map(sky));

const plate = (i) => { const sign = TWELVE[i]; return `<div class="leaf leaf--plate" style="--h:${sign.hue}"><img src="${figure(sign, 1024)}" alt="${sign.name}, as a gold figure"><p class="leaf__foot"><span>${sign.name}</span><span>${sign.dates}</span></p></div>`; };
const text = (i) => { const sign = TWELVE[i]; return `<div class="leaf leaf--text" style="--h:${sign.hue}"><div><h3>${sign.pride}</h3><p class="leaf__story">${sign.story}</p></div><div class="leaf__sky"><span>${skies[i]}</span><p>${sign.star.name}, ringed, ${sign.star.away}</p></div>${quote(sign)}<div class="leaf__buy">${buy(sign)}<p class="o-risk">${owns(sign)}</p></div></div>`; };

const root = await mount('atlas', `
  <section class="atlas" aria-labelledby="atlas-title">
    <header><h2 id="atlas-title">The book of the twelve</h2><p>People have told these stories for 2,400 years. Find yours.</p></header>
    <div class="book"><div class="book__spread" aria-live="polite"><div class="page page--left"></div><div class="page page--right"></div></div>
      <button class="edge edge--back" type="button" aria-label="Previous page"></button><button class="edge edge--on" type="button" aria-label="Next page"></button></div>
    <nav class="tabs12" aria-label="Open the book at a sign">${TWELVE.map((sign, i) => `<button type="button" data-sign="${i}" style="--h:${sign.hue}">${glyph(sign)}<span>${sign.name}</span></button>`).join('')}</nav>
  </section>
  <section class="record rise" aria-labelledby="record-title">
    <div class="record__head"><h2 id="record-title">The record</h2><p>All twelve, side by side. Prices are the closes on ${CLOSED}. Wallets were counted on ${COUNTED}.</p></div>
    <table><thead><tr><th scope="col">Sign</th><th scope="col">Price</th><th scope="col">Wallets</th><th scope="col">In the Cup</th><th scope="col">Official address, on Solana</th><th scope="col"><span class="hide">Buy</span></th></tr></thead>
    <tbody>${TWELVE.map((sign, i) => `<tr style="--h:${sign.hue}"><th scope="row"><button type="button" data-sign="${i}" data-up>${glyph(sign)}${sign.name}</button></th><td data-label="Price">${sign.price}</td><td data-label="Wallets">${sign.wallets}</td><td data-label="In the Cup">${sign.place}</td><td data-label="Address"><button type="button" class="address" data-copy="${sign.address}" aria-label="Copy the ${sign.name} address">${sign.address.slice(0, 6)}…${sign.address.slice(-6)}<span>Copy</span></button></td><td><a href="${sign.fomo}" target="_blank" rel="external nofollow noopener" aria-label="Buy ${sign.name} in Fomo">Buy</a></td></tr>`).join('')}</tbody></table>
  </section>
  <section data-buying class="before rise" aria-labelledby="before-title"><h2 id="before-title">Before you buy</h2><p class="before__who">${WHO}</p><ol>${STEPS('your sign').map(([title, words]) => `<li><h3>${title}</h3><p>${words}</p></li>`).join('')}</ol>${STORES}</section>
  <section class="month"><div class="cup-wrap"><div class="cup" id="cup-root"></div></div></section>
  <section class="last">${MORE}</section>
`, { cupAt: '#cup-root', onCup: (i) => show(i) });

const left = $('.page--left', root);
const right = $('.page--right', root);
const wide = matchMedia('(min-width: 901px)');

function mark() {
  $$('.tabs12 button', root).forEach((button, i) => button.setAttribute('aria-pressed', String(i === at)));
  const tabs = $('.tabs12', root);
  const on = $$('button', tabs)[at];
  tabs.scrollTo({ left: on.offsetLeft - tabs.clientWidth / 2 + on.clientWidth / 2, behavior: still() ? 'instant' : 'smooth' });
  root.cup?.update({ active: TWELVE[at].slug, mine: true, batch: { status: 'error' }, motionPaused: still() });
}
function set(i) { left.innerHTML = plate(i); right.innerHTML = text(i); }

async function show(i, forward = i > at) {
  if (i === at || busy || i < 0) return;
  const was = at;
  at = i;
  mark();
  if (still()) { set(i); return; }
  busy = true;
  const image = new Image();
  image.src = figure(TWELVE[i], 1024);
  await Promise.race([image.decode().catch(() => {}), new Promise((done) => { setTimeout(done, 900); })]);
  if (!wide.matches) {
    const spread = $('.book__spread', root);
    const way = forward ? -1 : 1;
    await spread.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${way * 40}px)`, opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished;
    set(i);
    await spread.animate([{ transform: `translateX(${way * -40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' }).finished;
    busy = false;
    return;
  }
  const turning = document.createElement('div');
  turning.className = `turning ${forward ? 'turning--on' : 'turning--back'}`;
  turning.setAttribute('aria-hidden', 'true');
  turning.inert = true;
  turning.innerHTML = forward ? `<div>${text(was)}</div><div>${plate(i)}</div>` : `<div>${plate(was)}</div><div>${text(i)}</div>`;
  $('.book__spread', root).append(turning);
  if (forward) right.innerHTML = text(i); else left.innerHTML = plate(i);
  await turning.animate([{ transform: 'rotateY(0)' }, { transform: `rotateY(${forward ? -180 : 180}deg)` }], { duration: 1050, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'forwards' }).finished;
  set(i);
  await Promise.all($$('img', root.querySelector('.book')).map((picture) => picture.decode().catch(() => {})));
  turning.remove();
  busy = false;
}

root.addEventListener('click', (event) => {
  const pick = event.target.closest('[data-sign]');
  if (pick) {
    if ('up' in pick.dataset) $('.atlas', root).scrollIntoView({ behavior: still() ? 'instant' : 'smooth' });
    show(Number(pick.dataset.sign));
  }
  if (event.target.closest('.edge--on')) show((at + 1) % 12, true);
  if (event.target.closest('.edge--back')) show((at + 11) % 12, false);
  const copy = event.target.closest('[data-copy]');
  if (copy) navigator.clipboard.writeText(copy.dataset.copy).then(() => { $('span', copy).textContent = 'Copied'; }, () => { $('span', copy).textContent = 'Not copied'; });
});
$('.atlas', root).addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') show((at + 1) % 12, true);
  else if (event.key === 'ArrowLeft') show((at + 11) % 12, false);
  else return;
  event.preventDefault();
});
let touch = null;
$('.book', root).addEventListener('touchstart', (event) => { touch = [event.touches[0].clientX, event.touches[0].clientY]; }, { passive: true });
$('.book', root).addEventListener('touchend', (event) => {
  const x = event.changedTouches[0].clientX - touch[0];
  const y = event.changedTouches[0].clientY - touch[1];
  if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) show((at + (x < 0 ? 1 : 11)) % 12, x < 0);
}, { passive: true });
set(at);
mark();

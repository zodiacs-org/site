import { $, $$, CLOSED, COUNTED, MORE, PHONE, STEPS, STORES, TWELVE, WHO, buy, figure, glyph, mount, opening, owns, quote, sky, still } from './shared.mjs';

let at = opening();
let busy = false;

const root = await mount('yours', `
  <nav class="rail" aria-label="Choose your sign">${TWELVE.map((sign, i) => `<button type="button" data-sign="${i}" style="--h:${sign.hue}">${glyph(sign)}<span>${sign.name}</span></button>`).join('')}</nav>
  <section class="you" aria-labelledby="you-name">
    <div class="you__stage"><button class="card" type="button" aria-expanded="false"><span class="card__in"><span class="card__front"></span><span class="card__back"></span></span></button></div>
    <div class="you__words" aria-live="polite"></div>
  </section>
  <section class="night" aria-labelledby="night-title"></section>
  <section class="match" aria-labelledby="match-title"><div class="match__line"></div><div class="cup-wrap"><div class="cup" id="cup-root"></div></div></section>
  <section data-buying class="have rise" aria-labelledby="have-title"></section>
  <section class="plain rise"><h2>The plain facts</h2><div class="plain__text"><p>${WHO}</p><div class="plain__address"></div>${MORE}</div></section>
`, { cupAt: '#cup-root', onCup: (i) => choose(i) });

const card = $('.card', root);

function face(sign) {
  root.style.setProperty('--h', sign.hue);
  $('.card__front', root).innerHTML = `<img src="${figure(sign, 1024)}" alt="${sign.name}, as a gold figure"><span class="card__name">${sign.name}<small>${sign.dates}</small></span>`;
  $('.card__back', root).innerHTML = `${glyph(sign)}<span class="card__story">${sign.story}</span><span class="card__by"><q>${sign.quote}</q><small>${sign.by}</small></span>`;
  card.setAttribute('aria-label', `${sign.name}. Turn the card for its story`);
}

function fill(sign) {
  $('.you__words', root).innerHTML = `<h2 id="you-name">${sign.pride}</h2>
    <p class="you__held"><b>${sign.wallets} wallets</b> held ${sign.name} on ${COUNTED}.</p>
    <p class="you__act">${buy(sign)}<button class="turn" type="button">Read its story</button></p><p class="o-risk">${owns(sign)}</p>`;
  $('.night', root).innerHTML = `<div class="night__sky"></div><div class="night__words"><h2 id="night-title">${sign.star.name}</h2><p>The ringed star in ${sign.name}, ${sign.star.away}.</p></div>`;
  sky(sign).then((svg) => { const box = $('.night__sky', root); if (TWELVE[at] === sign) { box.innerHTML = svg; watch.observe(box); } });
  const standing = sign.behind === '0' ? `leads the month with ${sign.points} points` : `has ${sign.points} points, ${sign.behind} behind ${sign.leader}`;
  $('.match__line', root).innerHTML = `<h2 id="match-title">${sign.place} place this month.</h2><p>The twelve signs play each other in the Zodiac Cup every month. ${sign.name} ${standing}, counted to ${CLOSED}.</p>`;
  $('.have', root).innerHTML = `<div class="have__words"><h2 id="have-title">Make ${sign.name} yours.</h2><ol>${STEPS(sign.name).map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol><p class="have__act">${buy(sign)}</p>${STORES}</div>${PHONE}`;
  $('.plain__address', root).innerHTML = `<p>The one official ${sign.name} address on Solana. Check it before you buy anywhere.</p><code>${sign.address}</code><button type="button" data-copy="${sign.address}">Copy address</button>`;
  $$('.rail button', root).forEach((button, i) => button.setAttribute('aria-pressed', String(i === at)));
  const on = $(`.rail [data-sign="${at}"]`, root);
  const rail = $('.rail', root);
  rail.scrollTo({ left: on.offsetLeft - rail.clientWidth / 2 + on.clientWidth / 2, behavior: still() ? 'instant' : 'smooth' });
  const video = $('.have video', root);
  new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !still()) video.play().catch(() => {}); else video.pause(); }).observe(video);
}

const watch = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => { if (isIntersecting) { target.classList.add('is-drawing'); watch.unobserve(target); } }), { threshold: 0.35 });

function turn(open = card.getAttribute('aria-expanded') !== 'true') {
  card.setAttribute('aria-expanded', String(open));
  const button = $('.turn', root);
  if (button) button.textContent = open ? 'Back to the figure' : 'Read its story';
}

async function choose(i) {
  if (i === at || busy || i < 0) return;
  at = i;
  const sign = TWELVE[i];
  const url = new URL(location.href);
  url.searchParams.set('sign', sign.slug);
  history.replaceState(null, '', url);
  root.cup?.update({ active: sign.slug, mine: true, batch: { status: 'error' }, motionPaused: still() });
  turn(false);
  if (still()) { face(sign); fill(sign); return; }
  busy = true;
  const image = new Image();
  image.src = figure(sign, 1024);
  const words = $('.you__words', root);
  words.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
  await Promise.all([
    card.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(90deg) scale(.94)' }], { duration: 300, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }).finished,
    Promise.race([image.decode().catch(() => {}), new Promise((done) => { setTimeout(done, 900); })]),
  ]);
  face(sign);
  fill(sign);
  words.getAnimations().forEach((motion) => motion.cancel());
  words.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.23,1,.32,1)' });
  const landing = card.animate([{ transform: 'rotateY(-90deg) scale(.94)' }, { transform: 'rotateY(0)' }], { duration: 620, easing: 'cubic-bezier(.2,.9,.3,1)' });
  card.getAnimations().filter((motion) => motion !== landing).forEach((motion) => motion.cancel());
  busy = false;
}

root.addEventListener('click', (event) => {
  const pick = event.target.closest('[data-sign]');
  if (pick) choose(Number(pick.dataset.sign));
  else if (event.target.closest('.card, .turn')) turn();
  const copy = event.target.closest('[data-copy]');
  if (copy) navigator.clipboard.writeText(copy.dataset.copy).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Select the address to copy it'; });
});
face(TWELVE[at]);
fill(TWELVE[at]);

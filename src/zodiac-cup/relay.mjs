import { $, $$, calm, clamp, onCalm, smooth } from './dom.mjs';
import { FORMS } from './forms.mjs';
import GLYPHS from './glyphs.json';
import { signIndex } from './record.mjs';
import { MEDIA, SIGNS } from './signs.mjs';

/**
 * The thesis graphic: the visitor's symbol stays put while about 2,400 years
 * of materials pass behind it, driven by the scroll. With reduced motion, or
 * once the visitor presses Pause motion, the eight carriers stand side by side
 * instead.
 */

const FILTERS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <filter id="f-clay" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".07" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceAlpha" in2="n" scale="2.4" xChannelSelector="A" yChannelSelector="A" result="g"/><feFlood flood-color="#4b3422" flood-opacity=".34"/><feComposite in2="g" operator="in" result="base"/><feGaussianBlur in="g" stdDeviation="1.7" result="b"/><feOffset in="b" dx="2.1" dy="2.5" result="o"/><feComposite in="g" in2="o" operator="out" result="in"/><feFlood flood-color="#1d130b" flood-opacity=".95"/><feComposite in2="in" operator="in" result="shade"/><feOffset in="b" dx="1.1" dy="1.4" result="p"/><feComposite in="p" in2="g" operator="out" result="rim"/><feFlood flood-color="#f6e8d0" flood-opacity=".9"/><feComposite in2="rim" operator="in" result="light"/><feMerge><feMergeNode in="light"/><feMergeNode in="base"/><feMergeNode in="shade"/></feMerge></filter>
  <filter id="f-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter>
  <filter id="f-press" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".28" numOctaves="2" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.7" result="d"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 6" result="w"/><feComposite in="d" in2="w" operator="in"/></filter>
  <pattern id="p-half" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.7" height="1.7" fill="#4a463c" fill-opacity=".62"/><circle cx=".85" cy=".85" r=".68" fill="#1d1b17"/></pattern>
  <linearGradient id="g-tile" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a274ea"/><stop offset="1" stop-color="#6f42c4"/></linearGradient>
</defs></svg>`;

/** The symbol as lit cells on an old screen. */
function pixels(path) {
  const cells = 30;
  const canvas = document.createElement('canvas');
  canvas.width = cells * 4;
  canvas.height = cells * 4;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.scale((cells * 4) / 100, (cells * 4) / 100);
  context.fill(new Path2D(path), 'evenodd');
  const { data } = context.getImageData(0, 0, cells * 4, cells * 4);
  const unit = 100 / cells;
  const side = (unit - 0.44).toFixed(2);
  let out = '';
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      let ink = 0;
      for (let q = 0; q < 16; q += 1) ink += data[((y * 4 + (q >> 2)) * cells * 4 + x * 4 + (q & 3)) * 4 + 3];
      if (ink > 255 * 7.2) out += `M${(x * unit + 0.22).toFixed(2)} ${(y * unit + 0.22).toFixed(2)}h${side}v${side}h-${side}z`;
    }
  }
  return out;
}

let current = 0;
const listeners = new Set();
/** The page tells the graphic which sign to carry. */
export function carry(slug) {
  const i = signIndex(slug);
  if (i === current || i < 0) return;
  current = i;
  listeners.forEach((listen) => listen(i));
}

export function mountRelay(section) {
  const box = $('.outlived__matter', section);
  const list = $('.outlived__forms', section);
  const ticks = $('.outlived__ticks', section);

  box.innerHTML = FILTERS + FORMS.map(([form]) => `<div class="layer l-${form}">${
    form === 'token' ? '<i class="coin"></i>' : `<img data-src="${MEDIA}matter/${form}" alt="" width="1300" height="1300">`
  }<svg class="gl" viewBox="0 0 100 100" aria-hidden="true">${
    form === 'phone' ? '<rect x="-17" y="-17" width="134" height="134" rx="31" fill="url(#g-tile)"/>' : ''
  }<path fill-rule="evenodd"/></svg></div>`).join('') + '<i class="edge"></i>';
  list.innerHTML = FORMS.map(([, when, what]) => `<li><b>${when}</b><span>${what}</span></li>`).join('');
  ticks.innerHTML = FORMS.map(() => '<i></i>').join('');

  const layers = $$('.layer', box);
  const items = $$('li', list);
  const marks = $$('i', ticks);
  const edge = $('.edge', box);
  const coin = $('.coin', box);

  // The pictures are fetched as the section comes near, never before.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    for (const image of layers.map((layer) => $('img', layer)).filter(Boolean)) {
      image.sizes = '(max-width: 760px) 60svh, 1000px';
      image.srcset = `${image.dataset.src}-s.webp 820w, ${image.dataset.src}.webp 1300w`;
      image.src = `${image.dataset.src}-s.webp`;
    }
  }, { rootMargin: '900px' });
  near.observe(section);

  const wear = (i) => {
    section.style.setProperty('--h', SIGNS[i].hue);
    const glyph = GLYPHS[SIGNS[i].slug];
    layers.forEach((layer) => $('path', layer).setAttribute('d', layer.classList.contains('l-crt') ? pixels(glyph) : glyph));
  };
  wear(current);
  listeners.add(wear);

  const parts = { section, box, layers, items, marks, edge, coin };
  const lay = (still) => (still ? spread(parts) : run(parts));
  let undo = lay(calm());
  const unwatch = onCalm((still) => {
    undo();
    undo = lay(still);
  });
  return () => {
    unwatch();
    undo();
    listeners.delete(wear);
    near.disconnect();
  };
}

/** The eight carriers side by side. Returns the way back. */
function spread({ section, layers, items, edge }) {
  section.classList.add('spread');
  layers.forEach((layer, i) => items[i].prepend(layer));
  return () => {
    section.classList.remove('spread');
    edge.before(...layers);
  };
}

/** One carrier giving way to the next as the page scrolls. Returns the way back. */
function run({ section, box, layers, items, marks, edge, coin }) {
  section.classList.add('runs');
  const last = FORMS.length - 1;
  let shown = -1;
  let frame = 0;
  const draw = () => {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (rect.top > innerHeight || rect.bottom < 0) return;
    const progress = clamp(-rect.top / (rect.height - innerHeight)) * FORMS.length;
    const { width, height } = box.getBoundingClientRect();
    let now = 0;
    let wipe = 100;
    for (let i = 1; i <= last; i += 1) {
      const t = smooth(clamp((progress - (i - 1) - 0.38) / 0.62));
      layers[i].style.clipPath = `inset(0 0 0 ${((1 - t) * 100).toFixed(2)}%)`;
      layers[i].style.visibility = t ? 'visible' : 'hidden';
      if (t > 0.5) now = i;
      if (t > 0 && t < 1) wipe = (1 - t) * 100;
    }
    edge.style.transform = `translateX(${(width * wipe) / 100}px)`;
    edge.style.opacity = wipe < 100 ? 1 : 0;
    // The last carrier closes from the whole panel to a coin around the symbol.
    const whole = Math.hypot(width, height) / 2 + 4;
    const close = smooth(clamp((progress - last - 0.1) / 0.62));
    coin.style.clipPath = `circle(${(whole + (Math.max(width, height) * 0.33 - whole) * close).toFixed(1)}px at 50% 50%)`;
    if (now === shown) return;
    shown = now;
    items.forEach((item, i) => item.classList.toggle('on', i === now));
    marks.forEach((mark, i) => mark.classList.toggle('on', i <= now));
  };
  const ask = () => { frame ||= requestAnimationFrame(draw); };
  const size = new ResizeObserver(ask);
  addEventListener('scroll', ask, { passive: true });
  size.observe(box);
  draw();
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('scroll', ask);
    size.disconnect();
    section.classList.remove('runs');
    [...layers, edge, coin].forEach((part) => part.removeAttribute('style'));
    [...items, ...marks].forEach((part) => part.classList.remove('on'));
  };
}

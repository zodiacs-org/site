import registry from '../../public/registry/zodiacs.registry.json';
import record from '../../public/assets/data/zodiac-cup.v1.json';
import { ASTROFOLIO_CARDS } from '../../src/astrofolio-cards.mjs';
import { formatCount, formatPoints, readCup } from '../../src/zodiac-cup/record.mjs';
import { SIGNS } from '../../src/zodiac-cup/signs.mjs';
import glyphs from '../../src/zodiac-cup/glyphs.json';

const cup = readCup(record);
const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
const day = (iso, options) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', ...options });
const price = (usd) => `$${usd.toFixed(Math.max(2, 3 - Math.floor(Math.log10(usd))))}`;

export const CLOSED = day(`${record.scoredTo}T00:00:00Z`);
export const COUNTED = day(record.crowd.readAt);
export const WALLETS = formatCount(record.crowd.holders.reduce((sum, n) => sum + n, 0));

export const TWELVE = SIGNS.map((sign, i) => {
  const asset = registry.assets.find((item) => item.sign === sign.slug);
  const place = cup.total.filter((points) => points > cup.total[i]).length;
  const top = Math.max(...cup.total);
  return {
    ...sign,
    ...ASTROFOLIO_CARDS.find((card) => card.sign === sign.slug),
    glyph: glyphs[sign.slug],
    wallets: formatCount(record.crowd.holders[i]),
    price: price(cup.closes[i]),
    address: asset.native.address,
    fomo: `https://fomo.family/coin?address=${asset.native.address}&chainId=1399811149`,
    place: cup.total.filter((points) => points === cup.total[i]).length > 1 ? `Joint ${ORDINALS[place].toLowerCase()}` : ORDINALS[place],
    points: formatPoints(cup.total[i]),
    behind: formatPoints(top - cup.total[i]),
    leader: SIGNS[cup.total.indexOf(top)].name,
  };
});

/** The sign the page opens on: the one in the address, or the season's. */
export function opening() {
  const asked = TWELVE.findIndex(({ slug }) => slug === new URLSearchParams(location.search).get('sign'));
  if (asked >= 0) return asked;
  const now = new Date();
  const key = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  const starts = [321, 420, 521, 621, 723, 823, 923, 1023, 1122, 1222, 120, 219];
  if (key >= 1222 || key < 120) return 9;
  return starts.reduce((found, start, i) => (start <= key && (found < 0 || start > starts[found]) ? i : found), -1);
}

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem('zodiacs:motion-paused') === '1';
export const figure = (sign, size = 768) => `/assets/sculptures/${size}/${sign.slug}.webp`;
export const glyph = (sign) => `<svg class="o-glyph" viewBox="0 0 100 100" aria-hidden="true"><path d="${sign.glyph}"/></svg>`;
export const buy = (sign, words = `Buy ${sign.name} in Fomo`) => `<a class="o-buy" href="${sign.fomo}" target="_blank" rel="external nofollow noopener">${words}</a>`;
export const RISK = 'Prices can swing sharply and may fall to zero. Buy only what you can afford to lose.';
export const owns = (sign) => `You buy the ${sign.name} token, not the figure, in Fomo, a free trading app. ${RISK}`;
export const quote = (sign) => `<figure class="o-quote"><blockquote>“${sign.quote}”</blockquote><figcaption>${sign.by}${sign.from ? `. Story from ${sign.from}` : ''}</figcaption></figure>`;

const skies = new Map();
/** The sign's stars, redrawn from the site's own chart without its frame. */
export function sky(sign) {
  if (!skies.has(sign.slug)) {
    skies.set(sign.slug, fetch(`/assets/constellations/${sign.slug}.svg`).then((file) => file.text()).then((text) => {
      const chart = new DOMParser().parseFromString(text, 'image/svg+xml');
      const lines = [...chart.querySelectorAll('g[fill="none"] path')].map((path) => path.getAttribute('d'));
      const stars = [...chart.querySelectorAll('circle.star')].map((star) => ['cx', 'cy', 'r'].map((name) => Number(star.getAttribute(name))).concat(star.classList.contains('focus')));
      const xs = stars.map(([x]) => x);
      const ys = stars.map(([, y]) => y);
      const box = [Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) - Math.min(...xs) + 60, Math.max(...ys) - Math.min(...ys) + 60];
      return `<svg class="o-sky" viewBox="${box.join(' ')}" role="img" aria-label="The stars of ${sign.name}, drawn from a star catalogue">
        ${lines.map((d, i) => `<path d="${d}" pathLength="1" style="--i:${i}"/>`).join('')}
        ${stars.map(([x, y, r, lead], i) => `<circle cx="${x}" cy="${y}" r="${(r * 1.1).toFixed(1)}" style="--i:${i}"/>${lead ? `<circle class="lead" cx="${x}" cy="${y}" r="13"/>` : ''}`).join('')}
      </svg>`;
    }));
  }
  return skies.get(sign.slug);
}

export const STEPS = (name) => [
  ['Get the app', 'Fomo is a free trading app for iPhone, Android and the web. Sign in with an email address or Apple ID.'],
  ['Add funds', 'Use Apple Pay where it is offered, or send money from a wallet or exchange you already have. Start small.'],
  [`Open ${name}`, `The button takes you straight to ${name}. Read the screen, then buy.`],
];
export const STORES = `<p class="o-stores"><a href="https://apps.apple.com/us/app/fomo-never-miss-out/id6741115427" rel="external nofollow noopener"><img src="/assets/badges/app-store-en.svg" width="144" height="48" alt="Download on the App Store"></a><a href="https://play.google.com/store/apps/details?id=family.fomo.app" rel="external nofollow noopener"><img src="/assets/badges/google-play-en.png" width="160" height="62" alt="Get it on Google Play"></a></p>`;
export const PHONE = '<div class="o-phone"><video muted loop playsinline preload="none" poster="/assets/fomo/fomo-zodiacs-poster.webp" aria-label="The Fomo app listing the twelve Zodiacs in one account"><source src="/assets/fomo/fomo-zodiacs.mp4" type="video/mp4"></video></div>';
export const WHO = 'Zodiacs.org runs Astrofolio. We hold some of these coins and take no fee when you buy one. They are thinly traded and can fall to zero, so buy only what you can afford to lose. The astrology tools and guides stay free whether you buy or not.';
export const MORE = '<nav class="o-more" aria-label="More from Astrofolio"><a href="/thesis/">The 2,400 year story</a><a href="/registry/">Check an address</a><a href="/registry/collection/">See what an address holds</a><a href="https://shop.app/m/41mzeq7f2h" rel="external noopener">Hoodie, cap and T-shirt</a></nav>';

/** Puts an option where the page's lower sections were, and wires what all three share. */
export async function mount(name, html, { cupAt, onCup } = {}) {
  const stack = await new Promise((done) => {
    const look = () => { const found = $('#root .campaign-stack'); if (found) done(found); else requestAnimationFrame(look); };
    look();
  });
  const root = document.createElement('div');
  root.className = `opt opt--${name}`;
  root.id = 'options';
  root.innerHTML = html;
  stack.after(root);
  document.documentElement.classList.add('has-option');

  const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (target.tagName === 'VIDEO') { if (isIntersecting && !still()) target.play().catch(() => {}); else target.pause(); } else if (isIntersecting) { target.classList.add('is-in'); seen.unobserve(target); }
  }), { threshold: 0.18 });
  $$('.rise, .o-phone video', root).forEach((node) => seen.observe(node));

  const jump = (node, above = 0) => scrollTo({ top: node.getBoundingClientRect().top + scrollY - above, behavior: still() ? 'instant' : 'smooth' });
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href="#the-twelve"], a[href="#buy"]');
    if (!link) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (link.hash === '#buy') jump($('[data-buying]', root), 90); else jump(root);
  }, true);

  if (cupAt) {
    const bundle = await import('/assets/zodiac-cup.js');
    const mounted = await bundle.cup($(cupAt, root), { choose: (slug) => onCup?.(TWELVE.findIndex((sign) => sign.slug === slug)) });
    mounted.update({ active: TWELVE[opening()].slug, mine: true, batch: { status: 'error' }, motionPaused: still() });
    root.cup = mounted;
  }

  const bar = document.createElement('nav');
  bar.className = 'o-switch';
  bar.setAttribute('aria-label', 'Prototype options');
  bar.innerHTML = ['yours', 'ring', 'atlas'].map((option, i) => `<a href="/${option}/#options"${option === name ? ' aria-current="page"' : ''}>${i + 1}. ${['Yours', 'The Ring', 'The Atlas'][i]}</a>`).join('');
  document.body.append(bar);
  if (location.hash === '#options') scrollTo({ top: root.getBoundingClientRect().top + scrollY, behavior: 'instant' });
  return root;
}

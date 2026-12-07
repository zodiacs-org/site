/**
 * The Sign Edition: the story-first opening of /astrofolio/ (ZOD-427).
 *
 * The first screen shows one sign's artwork, its heritage line and three
 * plain answers (what the token is, what it is not, and that buying is never
 * required) before any price or purchase control. The bag, the runway's
 * prices and the leaderboard sit one step below.
 *
 * The hydrated page renders this section in src/app.jsx (CampaignEdition);
 * this module renders the same markup for the no-JavaScript shell, between
 * the astrofolio-edition markers in public/astrofolio/index.html. The
 * committed shell carries the Leo render; scripts/stamp-astrofolio-season.mjs
 * re-renders it for the season at release, so a visitor's first request
 * already names the season's artwork.
 *
 * The shell's inline script runs before the first paint and focuses the sign
 * in a ?sign= link or the current season. Profile access belongs to the
 * hydrated application. The shell never reads a saved sign.
 */
import { NAV_SIGNS } from './wing-nav.mjs';
import { seasonsFromRegistry } from './astrofolio-season.mjs';

export const EDITION_START = '<!-- astrofolio-edition:start -->';
export const EDITION_END = '<!-- astrofolio-edition:end -->';
// The artwork tiers that scripts/build-figure-assets.mjs bakes. src/app.jsx
// offers the same three (artworkSrcset).
export const EDITION_ART_TIERS = Object.freeze([512, 768, 1024]);
// What the figure paints, not its box: it is contained in 76% of the frame's
// inner height. Up to 600px the frame is 5:4 and min(100vw - 32px, 460px)
// wide, so up to 492px the figure paints 60.8vw - 21px. A 3x phone up to
// 454px wide therefore takes the 768 tier, and a 2x desktop the 1024.
export const EDITION_ART_SIZES = '(max-width: 492px) calc(61vw - 21px), (max-width: 600px) 280px, (max-width: 900px) 380px, 440px';

export function editionArtSrcset(slug) {
  return EDITION_ART_TIERS.map((size) => `/assets/sculptures/${size}/${slug}.webp ${size}w`).join(', ');
}

// The page's words. src/app.jsx renders the same sentences, and
// scripts/astrofolio-edition.test.mjs holds the two halves together.
export const EDITION_COPY = Object.freeze({
  kicker: 'Astrofolio',
  title: 'Every sign has a story.',
  pickerLabel: 'Choose a sign',
  savedTag: 'Your sign',
  seasonTag: 'In season now',
  credit: 'Star positions: HYG Database v4.0, CC BY-SA 4.0.',
  onward: 'See all twelve and how buying works',
  explain: Object.freeze([
    Object.freeze({
      term: 'What it is',
      text: 'One of twelve official Zodiac tokens, one for each sign, with its own artwork and a public record you can check.',
    }),
    Object.freeze({
      term: 'What it is not',
      text: 'Not a reading, a forecast or financial advice. Prices can swing sharply and may fall to zero.',
    }),
    Object.freeze({
      term: 'Zero pressure',
      text: 'The astrology tools and guides stay free whether you buy or not. Buying never adds Race points.',
    }),
  ]),
});

// Each sign's heritage line: the collection's own short stories
// (SITE_SIGN_COPY in src/app.jsx), word for word.
export const EDITION_STORIES = Object.freeze({
  aries: 'The first spark. Aries marks the vernal equinox, long honored across civilizations as the renewal of time and the opening of the symbolic year.',
  taurus: 'The bull held sacred from Çatalhöyük to Knossos. Taurus carries a long memory of fertility, endurance, and material stewardship.',
  gemini: 'The twins. From Castor and Pollux to the dual nature of language itself, Gemini holds the symbol of human exchange and discourse.',
  cancer: 'The crab at the summer solstice. Cancer preserves the ancient image of home, memory, and the inner tide.',
  leo: 'The lion. Older than empires. Leo carries the sun at the height of summer. The symbol of radiant authority and visible self.',
  virgo: 'The maiden of the harvest. Virgo preserves the long lineage of craft, discernment, and the discipline of measure.',
  libra: 'The scales. The autumn equinox. Libra holds the symbol of balance, civic measure, and the law as a cultural form.',
  scorpio: 'The scorpion of the deep year. Scorpio carries the rites of transformation. The threshold between what passes and what endures.',
  sagittarius: 'The archer at the galactic center. Sagittarius preserves the impulse to travel, to inquire, to chart what lies beyond the known.',
  capricorn: 'The sea-goat. The winter solstice. Capricorn carries the long pattern of structure, lineage, and the building of enduring forms.',
  aquarius: 'The water-bearer. Aquarius holds the symbol of the unbound mind: invention, dissent, the long arc of cultural shift.',
  pisces: 'Two fishes bound by a silver cord. Pisces closes the wheel. The symbol of dissolution, depth, and the world before the next renewal.',
});

const ROMAN = Object.freeze(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']);
const MONTHS = Object.freeze([
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]);

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function titleCase(value) {
  const text = String(value || '');
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}` : text;
}

// "03-21 to 04-19" reads "March 21 to April 19", as the runway's looks do.
export function editionDates(range) {
  const match = /^(\d{2})-(\d{2}) to (\d{2})-(\d{2})$/u.exec(range || '');
  if (!match) throw new Error(`Astrofolio edition needs a Registry date range (${range ?? 'missing'})`);
  const [, sm, sd, em, ed] = match.map(Number);
  return `${MONTHS[sm - 1]} ${sd} to ${MONTHS[em - 1]} ${ed}`;
}

/** The twelve in zodiac order, with what the edition shows for each. */
export function editionSigns(registry) {
  if (!Array.isArray(registry?.assets) || registry.assets.length !== 12) {
    throw new Error('Astrofolio edition requires all 12 Registry assets');
  }
  return NAV_SIGNS.map(({ slug, hue }, index) => {
    const asset = registry.assets.find((candidate) => candidate.sign === slug);
    const story = EDITION_STORIES[slug];
    if (!asset?.displayName || !story) throw new Error(`Astrofolio edition is missing ${slug}`);
    return Object.freeze({
      slug,
      name: asset.displayName,
      numeral: ROMAN[index],
      dates: editionDates(asset.metadata?.dateRange),
      nature: `${titleCase(asset.metadata?.modality)} ${String(asset.metadata?.element || '').toLowerCase()} sign`,
      story,
      hue,
    });
  });
}

function artSources(slug) {
  return {
    stars: `/assets/constellations/${slug}.svg`,
    src: `/assets/sculptures/512/${slug}.webp`,
    srcset: editionArtSrcset(slug),
  };
}

// Runs before the first paint, right after the section. Mirrors the
// application's public choice: ?sign=, then the season by UTC date. A disc
// tapped before hydration is kept on data-edition-picked.
function editionScript(signs, seasons) {
  const ranges = Object.fromEntries(seasons.map(({ sign, start, end }) => [sign, [start, end]]));
  const hues = Object.fromEntries(signs.map(({ slug, hue }) => [slug, hue]));
  const data = JSON.stringify({ ranges, hues, season: EDITION_COPY.seasonTag })
    .replaceAll('<', '\\u003c');
  return `(function () {
  var edition = document.getElementById('edition');
  if (!edition) return;
  var data = ${data};
  var signs = Object.keys(data.ranges);
  function valid(value) {
    value = String(value || '').toLowerCase();
    return Object.prototype.hasOwnProperty.call(data.ranges, value) ? value : '';
  }
  function season() {
    var now = new Date();
    var day = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
    for (var index = 0; index < signs.length; index += 1) {
      var range = data.ranges[signs[index]];
      if (range[0] <= range[1] ? day >= range[0] && day <= range[1] : day >= range[0] || day <= range[1]) return signs[index];
    }
    return signs[0];
  }
  var requested = '';
  try { requested = valid(new URLSearchParams(location.search).get('sign')); } catch (error) {}
  var current = season();
  function show(slug) {
    var hue = data.hues[slug];
    edition.setAttribute('data-edition', slug);
    edition.style.setProperty('--sign', hue);
    var panels = edition.querySelectorAll('[data-edition-story]');
    for (var index = 0; index < panels.length; index += 1) {
      var panel = panels[index];
      var own = panel.getAttribute('data-edition-story');
      var on = own === slug;
      panel.classList.toggle('is-active', on);
      if (on) { panel.removeAttribute('aria-hidden'); panel.removeAttribute('inert'); }
      else { panel.setAttribute('aria-hidden', 'true'); panel.setAttribute('inert', ''); }
      var tag = panel.querySelector('[data-edition-tag]');
      if (tag) tag.textContent = own === current ? data.season : '';
    }
    var discs = edition.querySelectorAll('[data-edition-sign]');
    for (var item = 0; item < discs.length; item += 1) {
      if (discs[item].getAttribute('data-edition-sign') === slug) discs[item].setAttribute('aria-current', 'true');
      else discs[item].removeAttribute('aria-current');
    }
    var layer = edition.querySelector('[data-edition-layer]');
    if (!layer || layer.getAttribute('data-edition-layer') === slug) return;
    var name = edition.querySelector('[data-edition-story="' + slug + '"] .edition__name');
    var stars = layer.querySelector('.edition__stars');
    var figure = layer.querySelector('.edition__figure');
    layer.setAttribute('data-edition-layer', slug);
    layer.style.setProperty('--sign', hue);
    if (stars) stars.src = '/assets/constellations/' + slug + '.svg';
    if (figure) {
      figure.srcset = '/assets/sculptures/512/' + slug + '.webp 512w, /assets/sculptures/768/' + slug + '.webp 768w, /assets/sculptures/1024/' + slug + '.webp 1024w';
      figure.src = '/assets/sculptures/512/' + slug + '.webp';
      figure.alt = (name ? name.textContent : slug) + ' Zodiac artwork';
    }
  }
  show(requested || current);
  edition.addEventListener('click', function (event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var disc = event.target && event.target.closest ? event.target.closest('[data-edition-sign]') : null;
    if (!disc) return;
    event.preventDefault();
    var slug = disc.getAttribute('data-edition-sign');
    show(slug);
    edition.setAttribute('data-edition-picked', slug);
  });
}());`;
}

/**
 * The no-JavaScript edition, opened on `activeSlug` (the season's sign at
 * release). Every one of the twelve stories is in the markup, stacked in one
 * grid cell, so choosing a sign never changes the section's height; the disc
 * row is twelve links to the signs' records until a script takes it over.
 */
export function renderStaticEdition(registry, activeSlug, { indent = '      ', seasonSlug = activeSlug } = {}) {
  const signs = editionSigns(registry);
  const active = signs.find(({ slug }) => slug === activeSlug);
  if (!active) throw new Error(`Astrofolio edition cannot open on ${activeSlug}`);
  const art = artSources(active.slug);
  const stories = signs.map((item) => {
    const on = item.slug === active.slug;
    const tag = item.slug === seasonSlug ? EDITION_COPY.seasonTag : '';
    return [
      `<div class="edition__story${on ? ' is-active' : ''}" data-edition-story="${item.slug}" style="--sign:${item.hue}"${on ? '' : ' aria-hidden="true" inert'}>`,
      `  <p class="edition__meta"><b>${item.numeral}</b><span>${esc(item.dates)}</span><span class="edition__tag" data-edition-tag>${esc(tag)}</span></p>`,
      `  <h2 class="edition__name">${esc(item.name)}</h2>`,
      `  <p class="edition__nature">${esc(item.nature)}</p>`,
      `  <p class="edition__bio">${esc(item.story)}</p>`,
      `  <p class="edition__links"><a class="edition__record" href="/registry/${item.slug}/"><span>See the ${esc(item.name)} record</span><span aria-hidden="true">→</span></a><a class="edition__guide" href="/${item.slug}/">Read the free ${esc(item.name)} guide</a></p>`,
      '</div>',
    ];
  });
  const discs = signs.map((item) => (
    `<a class="edition__sign" href="/registry/${item.slug}/" data-edition-sign="${item.slug}" aria-label="${esc(item.name)}, ${esc(item.dates)}"${item.slug === active.slug ? ' aria-current="true"' : ''} style="--sign:${item.hue}"><img src="/assets/zodiac-icons/48/${item.slug}.webp" width="48" height="48" alt="" decoding="async"></a>`
  ));
  const explain = EDITION_COPY.explain.map(({ term, text }) => (
    `<div class="edition__box"><dt>${esc(term)}</dt><dd>${esc(text)}</dd></div>`
  ));
  const lines = [
    `<section class="edition" id="edition" aria-labelledby="static-edition-title" data-edition="${active.slug}" style="--sign:${active.hue}">`,
    '  <div class="edition__inner">',
    '    <header class="edition__head">',
    `      <p class="edition__kicker">${esc(EDITION_COPY.kicker)}</p>`,
    `      <h1 id="static-edition-title">${esc(EDITION_COPY.title)}</h1>`,
    '    </header>',
    '    <figure class="edition__art">',
    `      <div class="edition__layer is-shown" data-edition-layer="${active.slug}" style="--sign:${active.hue}">`,
    `        <img class="edition__stars" src="${art.stars}" width="720" height="460" alt="" decoding="async">`,
    `        <img class="edition__figure" src="${art.src}" srcset="${art.srcset}" sizes="${EDITION_ART_SIZES}" width="512" height="512" alt="${esc(active.name)} Zodiac artwork" fetchpriority="high" decoding="async">`,
    '      </div>',
    `      <figcaption class="edition__credit">${esc(EDITION_COPY.credit)}</figcaption>`,
    '    </figure>',
    '    <div class="edition__stories">',
    ...stories.flat().map((line) => `      ${line}`),
    '    </div>',
    `    <div class="edition__picker" role="group" aria-label="${esc(EDITION_COPY.pickerLabel)}">`,
    ...discs.map((line) => `      ${line}`),
    '    </div>',
    '    <dl class="edition__explain">',
    ...explain.map((line) => `      ${line}`),
    '    </dl>',
    `    <p class="edition__onward"><a href="#official-twelve"><span>${esc(EDITION_COPY.onward)}</span><span aria-hidden="true">↓</span></a></p>`,
    '  </div>',
    '</section>',
    '<script>',
    ...editionScript(signs, seasonsFromRegistry(registry)).split('\n').map((line) => `  ${line}`),
    '</script>',
  ];
  return lines.map((line) => `${indent}${line}`).join('\n');
}

/** Re-renders the shell's edition region for `sign`; throws when the region is missing or malformed. */
export function stampStaticEdition(html, sign, registry) {
  const source = String(html);
  const start = source.indexOf(EDITION_START);
  const end = source.indexOf(EDITION_END);
  if (start < 0 || end < start) throw new Error('Astrofolio edition markers are missing or malformed');
  const lineStart = source.lastIndexOf('\n', start) + 1;
  const indent = source.slice(lineStart, start);
  return `${source.slice(0, start + EDITION_START.length)}\n${renderStaticEdition(registry, sign, { indent })}\n${indent}${source.slice(end)}`;
}

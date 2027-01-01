/**
 * The twelve as plain HTML, for /astrofolio/ before or without JavaScript:
 * every card lying open with its story, its source and every way to buy, and
 * the table of their official addresses.
 *
 *   node scripts/astrofolio-cards-page.mjs          writes both regions
 *   node scripts/astrofolio-cards-page.mjs --check  fails if one is out of date
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASTROFOLIO_CARDS, CARDS_LEDE, CARDS_TITLE } from '../src/astrofolio-cards.mjs';
import { RISK } from '../src/zodiac-cup/record.mjs';
import { SIGNS } from '../src/zodiac-cup/signs.mjs';
import { withRegion } from './zodiac-cup-page.mjs';

export const CARDS_REGION = 'astrofolio-cards';
export const ADDRESSES_REGION = 'astrofolio-addresses';
const FOMO_SOLANA_CHAIN_ID = '1399811149';
const PAGE = fileURLToPath(new URL('../public/astrofolio/index.html', import.meta.url));
const REGISTRY = fileURLToPath(new URL('../public/registry/zodiacs.registry.json', import.meta.url));

function originOf(registry, sign) {
  const mint = registry.assets.find((item) => item.sign === sign)
    ?.representations?.find((item) => item.chain === 'solana')?.address;
  if (!mint) throw new Error(`The Registry has no Solana origin for ${sign}`);
  return mint;
}

export function renderStaticCards(registry) {
  const cards = ASTROFOLIO_CARDS.map((card) => {
    const { name, hue } = SIGNS.find(({ slug }) => slug === card.sign);
    const fomo = `https://fomo.family/coin?address=${encodeURIComponent(originOf(registry, card.sign))}&amp;chainId=${FOMO_SOLANA_CHAIN_ID}`;
    return [
      `    <article data-static-card="${card.sign}" style="--h:${hue}">`,
      `      <img src="/assets/sculptures/512/${card.sign}.webp" width="512" height="512" alt="" loading="lazy" decoding="async">`,
      `      <p class="deck__who"><strong>${name}</strong><span>${card.dates}</span></p>`,
      `      <h3>${card.pride}</h3>`,
      `      <p class="deck__story">${card.story}</p>`,
      `      <figure><blockquote>“${card.quote}”</blockquote><figcaption>${card.by}${card.from ? `<span>Story from ${card.from}</span>` : ''}</figcaption></figure>`,
      `      <p class="deck__links"><a href="${fomo}" rel="external nofollow" data-fomo-buy="${card.sign}">Buy ${name} with Fomo</a><a href="/astrofolio/how-to-buy/${card.sign}/">Other ways to buy</a><a href="/registry/${card.sign}/">${name} token record</a><a href="/${card.sign}/">Free ${name} guide</a></p>`,
      '    </article>',
    ].join('\n');
  });
  return [
    '<section class="deck" id="the-twelve" aria-labelledby="static-deck-title">',
    '  <span id="consumer-sign-preview" class="terminal-compat-target" aria-hidden="true"></span>',
    `  <header class="deck__head"><h2 id="static-deck-title">${CARDS_TITLE}</h2><p>${CARDS_LEDE}</p></header>`,
    '  <div class="deck__open">',
    ...cards,
    '  </div>',
    `  <p class="deck__risk">You buy the token, not the figure, in Fomo, a free trading app. ${RISK}</p>`,
    '</section>',
  ].join('\n');
}

/** Each sign and the one address that is really it. Nothing here changes from day to day. */
export function renderStaticAddresses(registry) {
  return [
    '<section class="twelve" id="all-twelve" aria-labelledby="static-twelve-title">',
    '  <span id="registry" class="terminal-compat-target" aria-hidden="true"></span>',
    '  <header><h2 id="static-twelve-title">All twelve, side by side.</h2><p>Names can be copied. The address is what makes a Zodiac the real one.</p></header>',
    '  <table role="table">',
    '    <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Sign</th><th role="columnheader" scope="col">Official address on Solana</th></tr></thead>',
    '    <tbody role="rowgroup">',
    ...SIGNS.map(({ slug, name, hue }) => `      <tr role="row" data-table-sign="${slug}" style="--h:${hue}"><th role="rowheader" scope="row"><a href="/registry/${slug}/">${name}</a></th><td role="cell" data-label="Address"><code>${originOf(registry, slug)}</code></td></tr>`),
    '    </tbody>',
    '  </table>',
    '</section>',
  ].join('\n');
}

export const stampCards = (html, registry) => withRegion(
  withRegion(html, CARDS_REGION, renderStaticCards(registry)),
  ADDRESSES_REGION,
  renderStaticAddresses(registry),
);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await readFile(PAGE, 'utf8');
  const next = stampCards(html, JSON.parse(await readFile(REGISTRY, 'utf8')));
  if (process.argv.includes('--check')) {
    if (next !== html) throw new Error('The cards in public/astrofolio/index.html are out of date: run node scripts/astrofolio-cards-page.mjs');
  } else if (next !== html) await writeFile(PAGE, next, 'utf8');
}

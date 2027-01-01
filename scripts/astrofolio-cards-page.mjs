/**
 * The twelve cards as plain HTML, for /astrofolio/ before or without
 * JavaScript: every story, its source and every way to buy, lying open.
 *
 *   node scripts/astrofolio-cards-page.mjs          writes the region
 *   node scripts/astrofolio-cards-page.mjs --check  fails if it is out of date
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASTROFOLIO_CARDS, CARDS_LEDE, CARDS_TITLE } from '../src/astrofolio-cards.mjs';
import { RISK } from '../src/zodiac-cup/record.mjs';
import { SIGNS } from '../src/zodiac-cup/signs.mjs';
import { withRegion } from './zodiac-cup-page.mjs';

export const CARDS_REGION = 'astrofolio-cards';
const FOMO_SOLANA_CHAIN_ID = '1399811149';
const PAGE = fileURLToPath(new URL('../public/astrofolio/index.html', import.meta.url));
const REGISTRY = fileURLToPath(new URL('../public/registry/zodiacs.registry.json', import.meta.url));

export function renderStaticCards(registry) {
  const cards = ASTROFOLIO_CARDS.map((card) => {
    const { name, hue } = SIGNS.find(({ slug }) => slug === card.sign);
    const asset = registry.assets.find((item) => item.sign === card.sign);
    const mint = asset?.representations?.find((item) => item.chain === 'solana')?.address;
    if (!mint) throw new Error(`The Registry has no Solana origin for ${card.sign}`);
    const fomo = `https://fomo.family/coin?address=${encodeURIComponent(mint)}&amp;chainId=${FOMO_SOLANA_CHAIN_ID}`;
    return [
      `    <article data-static-card="${card.sign}" style="--sign:${hue}">`,
      `      <img src="/assets/sculptures/512/${card.sign}.webp" width="512" height="512" alt="" loading="lazy" decoding="async">`,
      `      <p class="zcard__who"><span>${card.numeral}</span><strong>${name}</strong><span>${card.dates}</span></p>`,
      `      <h3>${card.pride}</h3>`,
      `      <p class="zcard__story">${card.story}</p>`,
      `      <figure class="zcard__quote"><blockquote>“${card.quote}”</blockquote><figcaption>${card.by}${card.from ? `<span>Story from ${card.from}</span>` : ''}</figcaption></figure>`,
      `      <p class="zcard__links"><a href="${fomo}" rel="external nofollow" data-fomo-buy="${card.sign}">Buy ${name} with Fomo</a><a href="/astrofolio/how-to-buy/${card.sign}/">Other ways to buy</a><a href="/registry/${card.sign}/">${name} token record</a><a href="/${card.sign}/">Free ${name} guide</a></p>`,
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

export const stampCards = (html, registry) => withRegion(html, CARDS_REGION, renderStaticCards(registry));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await readFile(PAGE, 'utf8');
  const next = stampCards(html, JSON.parse(await readFile(REGISTRY, 'utf8')));
  if (process.argv.includes('--check')) {
    if (next !== html) throw new Error('The cards in public/astrofolio/index.html are out of date: run node scripts/astrofolio-cards-page.mjs');
  } else if (next !== html) await writeFile(PAGE, next, 'utf8');
}

/**
 * The Zodiac Cup as plain HTML, for /astrofolio/ before or without JavaScript.
 *
 * Two regions of public/astrofolio/index.html come from here:
 *  - `zodiac-cup`: the leader's stadium, this month's table, and for each sign
 *    its buy button and links;
 *  - `zodiac-cup-record`: the record itself, which src/zodiac-cup/ reads so the
 *    table appears without waiting for another request.
 *
 * The committed page carries one real day as its example. The release stamp
 * (scripts/stamp-astrofolio-season.mjs, postbuild) renders both again from
 * public/assets/data/zodiac-cup.v1.json, so what ships is always the newest.
 */
import {
  RISK, RULE, countedTo, formatCount, formatPoints, readCup,
} from '../src/zodiac-cup/record.mjs';
import { MEDIA, SIGNS } from '../src/zodiac-cup/signs.mjs';
import { totalsOf } from './zodiac-cup-lib.mjs';

export const CUP_REGION = 'zodiac-cup';
export const CUP_RECORD_REGION = 'zodiac-cup-record';
const FOMO_SOLANA_CHAIN_ID = '1399811149';

const comment = (region, edge) => `<!-- ${region}:${edge} -->`;

/** The text between a region's two comments. */
export function regionOf(html, region) {
  const start = html.indexOf(comment(region, 'start'));
  const end = html.indexOf(comment(region, 'end'));
  if (start < 0 || end < start) throw new Error(`The Astrofolio page has no ${region} region`);
  return html.slice(start + comment(region, 'start').length, end);
}

function withRegion(html, region, content) {
  regionOf(html, region);
  const start = html.indexOf(comment(region, 'start')) + comment(region, 'start').length;
  const end = html.indexOf(comment(region, 'end'));
  const indent = html.slice(html.lastIndexOf('\n', end) + 1, end);
  const lines = content.split('\n').map((line) => (line ? indent + line : line)).join('\n');
  return `${html.slice(0, start)}\n${lines}\n${indent}${html.slice(end)}`;
}

const placeOf = (values, i) => 1 + values.filter((value) => value > values[i]).length;

/** The no-JavaScript Cup. `season` marks the sign whose season it is. */
export function renderStaticCup(record, registry, season) {
  const cup = readCup(record);
  if (!cup) throw new Error('The Zodiac Cup record does not follow from its own prices');
  const leader = SIGNS[cup.order[0]];
  const film = `${MEDIA}film/${leader.slug}`;
  const totals = totalsOf(cup.daily);
  const rows = cup.order.map((i) => {
    const { slug, name, hue } = SIGNS[i];
    const asset = registry.assets.find((item) => item.sign === slug);
    const mint = asset?.representations?.find((item) => item.chain === 'solana')?.address;
    if (!mint) throw new Error(`The Registry has no Solana origin for ${slug}`);
    const fomo = `https://fomo.family/coin?address=${encodeURIComponent(mint)}&amp;chainId=${FOMO_SOLANA_CHAIN_ID}`;
    return [
      `    <li class="cup-static__row${slug === season ? ' is-season' : ''}" data-static-sign="${slug}" style="--h:${hue}">`,
      `      <span class="cup-static__place">${placeOf(totals, i)}</span><img src="/assets/zodiac-icons/48/${slug}.webp" width="34" height="34" alt="" loading="lazy" decoding="async"><b>${name}</b><span class="cup-static__points">${formatPoints(totals[i])} points</span>`,
      `      <span class="cup-static__links"><a href="${fomo}" rel="external nofollow" data-fomo-buy="${slug}">Buy ${name} with Fomo</a><a href="/astrofolio/how-to-buy/${slug}/">Other ways to buy</a><a href="/registry/${slug}/">${name} token record</a><a href="/${slug}/">Free ${name} guide</a></span>`,
      '    </li>',
    ].join('\n');
  });
  return [
    '<section class="cup-static" id="the-twelve" aria-labelledby="static-cup-title">',
    '  <span id="consumer-sign-preview" class="terminal-compat-target" aria-hidden="true"></span>',
    '  <span id="market-snapshot" class="terminal-compat-target" aria-hidden="true"></span>',
    '  <span id="market-layer" class="terminal-compat-target" aria-hidden="true"></span>',
    '  <span id="terminal" class="terminal-compat-target" aria-hidden="true"></span>',
    `  <picture class="cup-static__stadium"><source media="(max-width: 1000px)" srcset="${film}-tall.webp" width="1200" height="1500"><img src="${film}.webp" width="2400" height="1500" alt="A night stadium seen from above, with the ${leader.name} stand in first place at the top. Its twelve stands form the zodiac wheel." loading="lazy" decoding="async"></picture>`,
    '  <h2 id="static-cup-title">The Zodiac Cup</h2>',
    `  <p>${cup.crowd ? `${formatCount(cup.crowd.all)} wallets fill the stands. ` : ''}One trophy a month.</p>`,
    `  <ol class="cup-static__table" role="list" aria-label="${cup.month} table">`,
    ...rows,
    '  </ol>',
    `  <p class="cup-static__note">${cup.final ? `The final table for ${cup.month}. ` : ''}${RULE}${cup.final ? '' : ` ${countedTo(cup)}`} A place in the table says nothing about what a price will do next.</p>`,
    `  <p class="cup-static__note">${RISK} <a href="/registry/technical/#market-transparency">How ranking works</a> <a href="/terminal/?rank=marketCap">View full market</a></p>`,
    '</section>',
  ].join('\n');
}

export function renderCupRecord(record) {
  // "<" never appears in the record; escape it anyway so no value can close the element.
  return `<script type="application/json" id="zodiac-cup-record">${JSON.stringify(record).replaceAll('<', '\\u003c')}</script>`;
}

/** Renders both regions of the page from a record. */
export function stampZodiacCup(html, { record, registry, season }) {
  return withRegion(
    withRegion(html, CUP_REGION, renderStaticCup(record, registry, season)),
    CUP_RECORD_REGION,
    renderCupRecord(record),
  );
}

/** The record a page currently carries. */
export const recordIn = (html) =>
  JSON.parse(regionOf(html, CUP_RECORD_REGION).match(/<script[^>]*>([\s\S]*?)<\/script>/u)[1]);

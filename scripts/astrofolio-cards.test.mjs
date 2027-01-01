/**
 * The twelve cards on /astrofolio/ are held to things outside this repository:
 * the words of the old books they quote, and the distances a star catalogue
 * gives (docs/design/astrofolio-cards/sources.json).
 */
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ASTROFOLIO_CARDS, CARDS_LEDE, CARDS_TITLE } from '../src/astrofolio-cards.mjs';
import { RISK } from '../src/zodiac-cup/record.mjs';
import { stampCards } from './astrofolio-cards-page.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const [html, app, bundle, registry, sources] = await Promise.all([
  read('public/astrofolio/index.html'),
  read('src/app.jsx'),
  read('public/assets/app.js'),
  read('public/registry/zodiacs.registry.json').then(JSON.parse),
  read('docs/design/astrofolio-cards/sources.json').then(JSON.parse),
]);
const LIGHT_YEARS_IN_A_PARSEC = 3.26156;
const plain = (value) => value.replaceAll('’', "'").replace(/\s+/gu, ' ').trim();

describe('the twelve cards', () => {
  it('has one card for each Registry sign, in the Registry\'s order', () => {
    expect(ASTROFOLIO_CARDS.map((card) => card.sign)).toEqual(registry.assets.map((asset) => asset.sign));
    expect(ASTROFOLIO_CARDS.map((card) => card.numeral)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']);
  });

  it.each(ASTROFOLIO_CARDS)('quotes $sign word for word from a dated, public translation', ({ sign, quote, by, from }) => {
    const passages = sources.passages[sign];
    const quoted = passages.find((entry) => entry.passage && plain(entry.passage).includes(plain(quote)));
    expect(quoted, `"${quote}" is in a recorded passage`).toBeDefined();
    expect(by).toContain(quoted.reference);
    if (from) expect(passages.map((entry) => entry.reference).some((reference) => from.includes(reference)), from).toBe(true);
    for (const { url, translation } of passages) {
      expect(url).toMatch(/^https:\/\/www\.theoi\.com\/Text\//u);
      expect(translation).toMatch(/\b19\d\d\b/u);
    }
  });

  it.each(ASTROFOLIO_CARDS)('gives the distance to the star of $sign as the catalogue has it', ({ sign, star }) => {
    const recorded = sources.stars[sign];
    const away = recorded.lightYears ?? recorded.parsecs * LIGHT_YEARS_IN_A_PARSEC;
    const rounded = away < 100 ? Math.round(away) : Math.round(away / 10) * 10;
    expect(star.name).toBe(recorded.name);
    expect(star.away).toMatch(new RegExp(`\\b${rounded} light.years`, 'u'));
  });

  it('promises nothing about price and keeps the house punctuation', () => {
    const words = [CARDS_TITLE, CARDS_LEDE, ...ASTROFOLIO_CARDS.flatMap(({ pride, story }) => [pride, story])].join('\n');
    expect(words).not.toMatch(/[–—]/u);
    expect(words).not.toMatch(/\b(?:price|profit|invest|returns?|moon|gains?|token|coin|sculptures?)\b/iu);
  });

  it('is the same in the script and in the page without JavaScript', () => {
    expect(stampCards(html, registry)).toBe(html);
    expect(bundle).toContain(`const ASTROFOLIO_CARDS=Object.freeze(${JSON.stringify(ASTROFOLIO_CARDS)});`);
    // The risk sits beside the button on every card.
    const back = app.slice(app.indexOf('function CardBack('), app.indexOf('function ZodiacCards('));
    expect(back).toContain(RISK);
  });
});

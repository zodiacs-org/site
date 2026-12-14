import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as artCards from '../src/lib/og-art-cards.mjs';

const { SIGN_PAINTING_REDRAWN } = artCards;

const generator = readFileSync(new URL('./build-og-void.mjs', import.meta.url), 'utf8');
const section = (flag) => {
  const start = generator.indexOf(`if (process.argv.includes('${flag}')) {`);
  expect(start, flag).toBeGreaterThan(-1);
  return generator.slice(start, generator.indexOf('process.exit(0);', start));
};

// public/assets/sign-art/ holds the paintings of 2026-12-09. A card family
// still published on the earlier paintings keeps its plain names, so drawing
// it again would put new art under a published name.
describe('cards kept on the earlier sign paintings', () => {
  it('names every family that draws on the sign paintings', () => {
    expect(Object.keys(SIGN_PAINTING_REDRAWN).sort()).toEqual(['horoscope', 'localizedHoroscope', 'localizedSign', 'pair', 'sign']);
  });

  it('are skipped by the English run unless their family was redrawn', () => {
    const run = section('--only-art-cards');
    expect(run).toContain("...(onNewPaintings('sign', 'English sign guide art cards') ? SIGNS.map((s) => [signArtCard(s.slug), artSignCard(s)]) : []),");
    expect(run).toContain("...(onNewPaintings('horoscope', 'English horoscope art cards')");
    expect(run).not.toMatch(/^\s*\.\.\.SIGNS\.(?:map|flatMap)\(/m);
  });

  it('are skipped by the localized run unless their family was redrawn', () => {
    const run = section('--only-localized-art-cards');
    expect(run).toContain("const localizedSigns = onNewPaintings('localizedSign', 'localized sign guide art cards');");
    expect(run).toContain("const localizedHoroscopes = onNewPaintings('localizedHoroscope', 'Spanish and Portuguese horoscope art cards');");
    expect(run).toContain('...(localizedSigns ? SIGNS.map(');
    expect(run).toContain('...(localizedHoroscopes && HOROSCOPE_ART_CARD_LOCALES.includes(locale) ? SIGNS.map(');
    expect(run).not.toMatch(/^\s*\.\.\.SIGNS\.(?:map|flatMap)\(/m);
  });

  // The generator takes the cards' module in one destructured import. A name
  // it reads without taking it there parses, and throws only when a run reaches
  // the line: the guard below did, on SIGN_PAINTING_REDRAWN, in a first draft.
  it('reads nothing from the art cards module that the generator has not imported', () => {
    const end = generator.indexOf("} = await import(pathToFileURL(resolve(root, 'src/lib/og-art-cards.mjs')).href);");
    expect(end).toBeGreaterThan(-1);
    const start = generator.lastIndexOf('const {', end);
    const imported = new Set(generator.slice(start, end).match(/[A-Za-z_$][\w$]*/g));
    const code = (generator.slice(0, start) + generator.slice(end))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    const declared = (name) => new RegExp(`(?:const|let|function|async function)\\s+${name}\\b`).test(code);
    const missing = Object.keys(artCards).filter(
      (name) => !imported.has(name) && !declared(name) && new RegExp(`(?<![\\w$.'"\`-])${name}(?![\\w$'"\`-])`).test(code),
    );
    expect(missing).toEqual([]);
    expect(imported.has('SIGN_PAINTING_REDRAWN')).toBe(true);
  });
});

describe('the orbit previews', () => {
  it('draws all 78 pairs with the same geometry and icon library as the pages', () => {
    expect(generator).toContain('pairOrbits(left, right)');
    expect(generator).not.toContain('composePairArt');
    expect(generator).not.toContain('--sign-art-cache');
    expect(generator).toContain('ceiling: () => [PAIR_ART_CARDS, ORBIT_PAIR_MAX_TOTAL_BYTES],');
    expect(artCards.PAIR_ART_CARDS).toHaveLength(78);
    for (const path of artCards.PAIR_ART_CARDS) {
      expect(path.startsWith('/assets/og/v11/pair/')).toBe(true);
      expect(artCards.VESPRO_PAIR_ART_CARDS).not.toContain(path);
      expect(artCards.REPLACED_PAIR_ART_CARDS).not.toContain(path);
    }
  });
});

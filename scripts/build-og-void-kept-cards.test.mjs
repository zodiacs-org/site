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

  it('are skipped by every run that draws the pair family', () => {
    expect(generator).toContain("if (name === 'pair' && !onNewPaintings('pair', 'sign pair art cards')) return { count: 0, written: 0 };");
    expect(generator).toContain('if (SIGN_PAINTING_REDRAWN[family]) return true;');
  });
});

// Since 2026-12-10 the pair cards are put together from build-sign-art's
// cache (scripts/lib/pair-art-card.mjs), which is never committed. A run
// without it leaves the published pair cards alone and says so.
describe('the sign pair cards on the 2026-12-09 paintings', () => {
  it('are drawn only from the sign art cache, checked first, and kept as published without one', () => {
    const guard = generator.indexOf("if (name === 'pair' && !onNewPaintings('pair', 'sign pair art cards'))");
    const noCache = generator.indexOf("if (name === 'pair' && !SIGN_ART_CACHE) {");
    const check = generator.indexOf("if (name === 'pair') await checkSignArtCache(SIGN_ART_CACHE);");
    const draw = generator.indexOf('const family = ART_PAGE_FAMILIES[name];', check);
    expect(guard).toBeGreaterThan(-1);
    expect(noCache).toBeGreaterThan(guard);
    expect(check).toBeGreaterThan(noCache);
    expect(draw).toBeGreaterThan(check);
    expect(generator.slice(noCache, check)).toContain('return { count: 0, written: 0 };');
    expect(generator).toContain("const signArtCacheAt = process.argv.indexOf('--sign-art-cache');");
    expect(generator).toContain('const { png } = await composePairArt(slug, SIGN_ART_CACHE);');
  });

  it('go to v10 under their own ceiling, never over the cards on the earlier paintings', () => {
    expect(SIGN_PAINTING_REDRAWN.pair).toBe(true);
    expect(artCards.PAIR_ART_CARDS.every((path) => path.startsWith(`${artCards.SIGN_PAINTING_PAIR_ART_CARD_DIR}/`))).toBe(true);
    expect(artCards.REPLACED_PAIR_ART_CARDS.every((path) => path.startsWith(`${artCards.PAIR_ART_CARD_DIR}/`))).toBe(true);
    expect(generator).toContain('ceiling: () => [PAIR_ART_CARDS, SIGN_PAINTING_PAIR_ART_CARDS_MAX_TOTAL_BYTES],');
  });
});

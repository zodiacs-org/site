import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SIGN_PAINTING_REDRAWN } from '../src/lib/og-art-cards.mjs';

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

  it('are skipped by every run that draws the pair family', () => {
    expect(generator).toContain("if (name === 'pair' && !onNewPaintings('pair', 'sign pair art cards')) return { count: 0, written: 0 };");
    expect(generator).toContain('if (SIGN_PAINTING_REDRAWN[family]) return true;');
  });
});

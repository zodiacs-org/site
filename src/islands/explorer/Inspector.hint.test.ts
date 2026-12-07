import { readFileSync } from 'node:fs';
import { h } from 'preact';
import render from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { CATALOG_LOCALES, t } from '../../lib/i18n';
import type { ChartSceneModel } from '../../lib/scene/types';
import Inspector, { inspectorEmptyHint } from './Inspector';

const island = readFileSync(new URL('../ChartCalculator.tsx', import.meta.url), 'utf8');

// What each catalog calls the parts the hint can name, and its keyboard clause.
const WORDS = {
  en: { planet: /planet/, sign: /sign/, house: /house/, aspect: /aspect/, keys: /arrow keys/ },
  es: { planet: /planeta/, sign: /signo/, house: /casa/, aspect: /aspecto/, keys: /flechas/ },
  pt: { planet: /planeta/, sign: /signo/, house: /casa/, aspect: /aspecto/, keys: /setas/ },
  fr: { planet: /planète/, sign: /signe/, house: /maison/, aspect: /aspect/, keys: /fléchées/ },
  it: { planet: /pianeta/, sign: /segno/, house: /casa/, aspect: /aspetto/, keys: /freccia/ },
  ru: { planet: /планет/, sign: /знак/, house: /дом/, aspect: /аспект/, keys: /стрелками/ },
} as const;

const scene = { bodies: [], houses: null, aspects: [], signs: [], flags: [] } as unknown as ChartSceneModel;
const hintOf = (locale: (typeof CATALOG_LOCALES)[number], props: { housesVisible?: boolean; aspectsVisible?: boolean }) => {
  const out = render(h(Inspector, { scene, selection: null, onSelect: () => {}, locale, ...props }));
  return out.match(/<p class="insp__hint">([^<]*)<\/p>/)?.[1].replace(/&#39;|&rsquo;/g, '’');
};

describe('Inspector empty-selection hint', () => {
  it('covers every catalog locale', () => {
    expect(Object.keys(WORDS).sort()).toEqual([...CATALOG_LOCALES].sort());
  });

  it.each(CATALOG_LOCALES)('%s: names houses and aspect lines only while the wheel draws them', (locale) => {
    const words = WORDS[locale];
    expect(inspectorEmptyHint(locale, true, true)).toBe(t(locale, 'explorerHint'));
    const cases: [boolean, boolean][] = [[false, false], [true, false], [false, true]];
    for (const [houses, aspects] of cases) {
      const hint = inspectorEmptyHint(locale, houses, aspects);
      expect(hint, `${locale} houses=${houses} aspects=${aspects}`).toMatch(words.planet);
      expect(hint).toMatch(words.sign);
      // The arrow keys move between placements at every level.
      expect(hint).toMatch(words.keys);
      if (houses) expect(hint).toMatch(words.house); else expect(hint).not.toMatch(words.house);
      if (aspects) expect(hint).toMatch(words.aspect); else expect(hint).not.toMatch(words.aspect);
      expect(hint).not.toMatch(/[\u2013\u2014]/);
    }
    // The catalog's full hint names both.
    expect(t(locale, 'explorerHint')).toMatch(words.house);
    expect(t(locale, 'explorerHint')).toMatch(words.aspect);
  });

  it('keeps the English Beginner hint to what the Beginner wheel draws', () => {
    expect(inspectorEmptyHint('en', false, false)).toBe('Tap any planet or sign to inspect it, or focus the wheel and use the arrow keys.');
    expect(inspectorEmptyHint('en', true, false)).toBe('Tap any planet, sign, or house to inspect it, or focus the wheel and use the arrow keys.');
    expect(inspectorEmptyHint('en', false, true)).toBe('Tap any planet, sign, or aspect line to inspect it, or focus the wheel and use the arrow keys.');
  });

  it('renders the hint in the empty inspector, and the full hint for callers that pass nothing', () => {
    expect(hintOf('en', { housesVisible: false, aspectsVisible: false })).toBe(inspectorEmptyHint('en', false, false));
    expect(hintOf('fr', { housesVisible: true, aspectsVisible: false })).toBe(inspectorEmptyHint('fr', true, false));
    expect(hintOf('ru', {})).toBe(t('ru', 'explorerHint'));
    expect(render(h(Inspector, { scene, selection: null, onSelect: () => {}, locale: 'en' }))).toContain('class="insp insp--hint"');
  });

  it('takes what it names from what the wheel draws, at both of the chart island’s inspectors', () => {
    // One source for the drawing and the hint: the cusps and aspect lines handed to the wheel.
    expect(island).toContain('cusps={viewCusps}');
    expect(island).toContain('aspects={wheelAspects}');
    expect(island.match(/housesVisible=\{viewCusps !== null\}/g)).toHaveLength(2);
    expect(island.match(/aspectsVisible=\{wheelAspects\.length > 0\}/g)).toHaveLength(2);
    // Beginner draws neither; no time draws no houses; other lenses draw no natal aspect lines.
    expect(island).toMatch(/const viewCusps = showHouses\s+\? \(tourVisual\?\.cusps \?\? chart\?\.houses\?\.cusps \?\? null\)\s+: null;/);
    expect(island).toMatch(/const wheelAspects = mode === 'full' && chart && lens === 'natal'/);
    const beginner = island.slice(island.indexOf("if (level === 'beginner') {"), island.indexOf('} else if (kept) {'));
    expect(beginner).toContain('return false; });');
    expect(beginner).toContain('return []; });');
  });
});

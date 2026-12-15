import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { ART, ART_WIDTHS, artSrc, artSrcset } from '../lib/art';
import {
  LEARN_COVER_ALT,
  LEARN_COVER_LOCALES,
  LEARN_COVER_WORDS,
  learnCoverAlt,
  learnCoverName,
  learnCoverSrc,
  learnCoverSrcset,
} from './learn-cover-art.mjs';
import { ES_ADDITIONS } from '../strings/additions.es.mjs';
import { FR_ADDITIONS } from '../strings/additions.fr.mjs';
import { IT_ADDITIONS } from '../strings/additions.it.mjs';
import { PT_ADDITIONS } from '../strings/additions.pt.mjs';

const root = process.cwd();
const catalogs: Record<string, Record<string, string>> = {
  es: ES_ADDITIONS,
  pt: PT_ADDITIONS,
  fr: FR_ADDITIONS,
  it: IT_ADDITIONS,
};
type Locale = 'es' | 'pt' | 'fr' | 'it';
const locales = LEARN_COVER_LOCALES as readonly Locale[];
const parts = ['signs', 'planets', 'houses', 'aspects'] as const;

describe('Learn cover in the released languages (ZOD-548)', () => {
  it('covers exactly Spanish, Portuguese, French and Italian', () => {
    expect([...LEARN_COVER_LOCALES].sort()).toEqual(['es', 'fr', 'it', 'pt']);
    expect(Object.keys(LEARN_COVER_WORDS).sort()).toEqual(['es', 'fr', 'it', 'pt']);
    expect(Object.keys(LEARN_COVER_ALT).sort()).toEqual(['es', 'fr', 'it', 'pt']);
  });

  it('gives each language four distinct lower-case words with no em or en dash', () => {
    for (const locale of locales) {
      const words = LEARN_COVER_WORDS[locale];
      expect(Object.keys(words)).toEqual([...parts]);
      for (const part of parts) {
        expect(words[part]).toBe(words[part].toLocaleLowerCase(locale));
        expect(words[part]).not.toMatch(/[–—]/u);
      }
      expect(new Set(Object.values(words)).size).toBe(4);
      expect(LEARN_COVER_ALT[locale]).not.toMatch(/[–—]/u);
    }
  });

  it('uses the language\'s own catalog words for planets and houses', () => {
    for (const locale of locales) {
      const catalog = catalogs[locale];
      expect(LEARN_COVER_WORDS[locale].planets).toBe(catalog['schema.breadcrumbLabels.planets'].toLocaleLowerCase(locale));
      expect(LEARN_COVER_WORDS[locale].houses).toBe(catalog['schema.breadcrumbLabels.houses'].toLocaleLowerCase(locale));
    }
  });

  it('names all four parts in each language\'s alt text', () => {
    for (const locale of locales) {
      for (const part of parts) expect(LEARN_COVER_ALT[locale]).toContain(LEARN_COVER_WORDS[locale][part]);
    }
  });

  it('ships every file at the English cover\'s sizes', async () => {
    const english = ART['learn-cover-anatomy'];
    for (const locale of locales) {
      for (const width of ART_WIDTHS) {
        for (const format of ['webp', 'avif'] as const) {
          const file = join(root, 'public', learnCoverSrc(locale, width, format));
          expect(existsSync(file), file).toBe(true);
          const meta = await sharp(file).metadata();
          expect([meta.width, meta.height]).toEqual([width, Math.round((width * english.height) / english.width)]);
        }
      }
    }
  });

  it('picks the language\'s cover and leaves English and other languages on the published one', () => {
    for (const locale of locales) {
      expect(learnCoverName(locale)).toBe(`learn-cover-anatomy-${locale}`);
      expect(learnCoverSrcset(locale, 'avif')).toContain(`/assets/art/learn-cover-anatomy-${locale}-720.avif 720w`);
      expect(learnCoverAlt(locale)).toBe(LEARN_COVER_ALT[locale]);
    }
    for (const locale of [undefined, null, '', 'en', 'ru', 'tr', 'zh-hans']) {
      expect(learnCoverName(locale)).toBe('learn-cover-anatomy');
      expect(learnCoverAlt(locale)).toBeUndefined();
    }
  });

  it('spells the English cover exactly as src/lib/art.ts does', () => {
    for (const width of ART_WIDTHS) {
      for (const format of ['webp', 'avif'] as const) {
        expect(learnCoverSrc('en', width, format)).toBe(artSrc('learn-cover-anatomy', width, format));
      }
    }
    expect(learnCoverSrcset('en')).toBe(artSrcset('learn-cover-anatomy'));
    expect(learnCoverSrcset('en', 'avif')).toBe(artSrcset('learn-cover-anatomy', 'avif'));
  });
});

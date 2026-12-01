import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  HERO_ART,
  HERO_ART_BAND_WIDTHS,
  HERO_ART_WIDE_WIDTHS,
  heroArtHeight,
  heroArtSrc,
  heroArtSrcset,
} from './hero-art.mjs';

const root = process.cwd();
const dir = join(root, 'public/assets/art/hero');
const names = Object.keys(HERO_ART);
const cuts = [
  ...HERO_ART_WIDE_WIDTHS.map((width) => ['wide', width] as const),
  ...HERO_ART_BAND_WIDTHS.map((width) => ['band', width] as const),
];
const formats = ['avif', 'webp'] as const;

/** A page's first-screen picture: nothing here may be heavy. */
const AVIF_BUDGET = 90 * 1024;
const WEBP_BUDGET = 160 * 1024;

function pagesUsingHeroArt(): Array<{ file: string; names: string[] }> {
  const found: Array<{ file: string; names: string[] }> = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder)) {
      const path = join(folder, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith('.astro')) {
        const source = readFileSync(path, 'utf8');
        const used = [...source.matchAll(/<HeroArt\b[^>]*?\bname="([^"]+)"/g)].map((match) => match[1]);
        if (used.length) found.push({ file: path.slice(root.length + 1), names: used });
      }
    }
  };
  // Pages, and the shared page components some of them render it through.
  walk(join(root, 'src/pages'));
  walk(join(root, 'src/components'));
  return found;
}

describe('hero art', () => {
  it('ships every cut of every picture, at its stated size and within budget', async () => {
    for (const name of names) {
      for (const [cut, width] of cuts) {
        for (const format of formats) {
          const file = join(root, 'public', heroArtSrc(name, cut, width, format));
          expect(existsSync(file), file).toBe(true);
          const meta = await sharp(file).metadata();
          expect([meta.width, meta.height], file).toEqual([width, heroArtHeight(cut, width)]);
          expect(statSync(file).size, file).toBeLessThanOrEqual(format === 'avif' ? AVIF_BUDGET : WEBP_BUDGET);
        }
      }
    }
  });

  it('keeps no file that the list does not name', () => {
    const expected = new Set(
      names.flatMap((name) => cuts.flatMap(([cut, width]) => formats.map((format) => `${name}-${cut}-${width}.${format}`))),
    );
    expect(new Set(readdirSync(dir))).toEqual(expected);
  });

  it('describes each picture in a sentence, with no dash and no gold', () => {
    for (const [name, art] of Object.entries(HERO_ART)) {
      expect(art.alt.length, name).toBeGreaterThan(30);
      expect(art.alt, name).toMatch(/\.$/);
      expect(art.alt, name).not.toMatch(/[–—]/);
      expect(art.alt, name).not.toMatch(/\b(gold|golden|brass|gilt)\b/i);
      expect(art.band.left + art.band.width, name).toBeLessThanOrEqual(1);
    }
  });

  it('builds a srcset the browser can choose from', () => {
    expect(heroArtSrcset('solar-eclipse', 'wide', 'avif')).toBe(
      '/assets/art/hero/solar-eclipse-wide-960.avif 960w, /assets/art/hero/solar-eclipse-wide-1440.avif 1440w',
    );
    expect(heroArtSrcset('solar-eclipse', 'band', 'webp')).toBe(
      '/assets/art/hero/solar-eclipse-band-780.webp 780w, /assets/art/hero/solar-eclipse-band-1170.webp 1170w',
    );
  });

  it('is placed only with a listed picture, once per page, and every picture has a page', () => {
    const pages = pagesUsingHeroArt();
    const placed = new Set<string>();
    for (const page of pages) {
      expect(page.names.length, page.file).toBe(1);
      expect(names, page.file).toContain(page.names[0]);
      placed.add(page.names[0]);
    }
    expect([...placed].sort()).toEqual([...names].sort());
  });
});

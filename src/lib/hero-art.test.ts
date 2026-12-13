import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import {
  HERO_ART,
  HERO_ART_LOCALES,
  HERO_ART_BAND_WIDTHS,
  HERO_ART_BANNER_WIDTHS,
  HERO_ART_WIDE_WIDTHS,
  heroArtAlt,
  heroArtCuts,
  heroArtHeight,
  heroArtSrc,
  heroArtSrcset,
} from './hero-art.mjs';

const root = process.cwd();
const dir = join(root, 'public/assets/art/hero');
const names = Object.keys(HERO_ART) as (keyof typeof HERO_ART)[];
const CUT_WIDTHS = { wide: HERO_ART_WIDE_WIDTHS, band: HERO_ART_BAND_WIDTHS, banner: HERO_ART_BANNER_WIDTHS } as const;
/** The files a picture ships: the band, and above it the wide frame or the banner. */
const cutsOf = (name: keyof typeof HERO_ART) =>
  heroArtCuts(name).flatMap((cut) => CUT_WIDTHS[cut].map((width) => [cut, width] as const));
const formats = ['avif', 'webp'] as const;
/** The full-size original every cut is taken from. */
const MASTER = { width: 2528, height: 1696 };

/** A page's first-screen picture: nothing here may be heavy. */
const AVIF_BUDGET = 90 * 1024;
const WEBP_BUDGET = 160 * 1024;

/** The words for gold and brass in each language, which no description uses. */
const GILT_WORDS: Record<string, RegExp> = {
  en: /\b(gold|golden|brass|gilt|gilded)\b/i,
  es: /\b(oro|dorad[oa]s?|lat[oó]n)\b/i,
  fr: /\b(or|dor[ée]e?s?|laiton)\b/i,
  it: /\b(oro|dorat[oaie]|ottone)\b/i,
  pt: /\b(ouro|dourad[oa]s?|lat[aã]o)\b/i,
  ru: /(золот|латун)/i,
};

const LOCALE_FOLDERS = new Set(['es', 'fr', 'it', 'pt', 'ru']);

interface Placement {
  file: string;
  name: string;
  /** The page's language: a locale, or `each` where one shared file serves several. */
  locale: string;
}

function placementsOfHeroArt(): Placement[] {
  const found: Placement[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder)) {
      const path = join(folder, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith('.astro')) {
        const file = path.slice(root.length + 1);
        const source = readFileSync(path, 'utf8');
        for (const match of source.matchAll(/<HeroArt\b([^>]*?)\/>/g)) {
          const attributes = match[1];
          const name = /\bname="([^"]+)"/.exec(attributes)?.[1] ?? '';
          const literal = /\blocale="([^"]+)"/.exec(attributes)?.[1];
          const folder = /^src\/pages\/([^/]+)\//.exec(file)?.[1] ?? '';
          let locale: string;
          if (literal) locale = literal;
          else if (/\blocale=\{/.test(attributes)) locale = 'each';
          else locale = 'en';
          found.push({ file, name, locale });
          // A page in a language's folder names that language.
          if (LOCALE_FOLDERS.has(folder)) expect(locale, file).toBe(folder);
          // A page that serves other languages passes its own, so the alt text follows it.
          if (folder.startsWith('[') || (!file.startsWith('src/pages/') && /\blocale\b/.test(source.split('---')[1] ?? ''))) {
            expect(locale, file).toBe('each');
          }
        }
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
      for (const [cut, width] of cutsOf(name)) {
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
      names.flatMap((name) => cutsOf(name).flatMap(([cut, width]) => formats.map((format) => `${name}-${cut}-${width}.${format}`))),
    );
    expect(new Set(readdirSync(dir))).toEqual(expected);
  });

  it('describes each picture in a sentence in every language, with no dash and no gold', () => {
    expect([...HERO_ART_LOCALES]).toEqual(['en', 'es', 'fr', 'it', 'pt', 'ru']);
    for (const [name, art] of Object.entries(HERO_ART)) {
      expect(Object.keys(art.alt).sort(), name).toEqual([...HERO_ART_LOCALES].sort());
      for (const locale of HERO_ART_LOCALES) {
        const alt = heroArtAlt(name as keyof typeof HERO_ART, locale);
        expect(alt.length, `${name} ${locale}`).toBeGreaterThan(30);
        expect(alt, `${name} ${locale}`).toMatch(/\.$/);
        expect(alt, `${name} ${locale}`).not.toMatch(/[–—]/);
        expect(alt, `${name} ${locale}`).not.toMatch(GILT_WORDS[locale]);
        if (locale !== 'en') expect(alt, `${name} ${locale}`).not.toBe(heroArtAlt(name as keyof typeof HERO_ART, 'en'));
      }
      expect(art.band.left + art.band.width, name).toBeLessThanOrEqual(1);
      if ('layout' in art) {
        expect(art.layout, name).toBe('banner');
        // The subject begins below the cut's top edge and the horizon below it.
        expect(art.banner.top, name).toBeGreaterThan(0);
        expect(art.banner.horizon, name).toBeGreaterThan(art.banner.top);
        expect(art.banner.horizon, name).toBeLessThan(1);
        // The 3:1 cut across the original's full width fits inside it.
        const cutHeight = heroArtHeight('banner', MASTER.width);
        expect(cutHeight, name).toBe(843);
        expect(art.banner.centerY * MASTER.height - cutHeight / 2, name).toBeGreaterThanOrEqual(0);
        expect(art.banner.centerY * MASTER.height + cutHeight / 2, name).toBeLessThanOrEqual(MASTER.height);
        // The banner takes the wide frame's place.
        expect('wide' in art, name).toBe(false);
      }
    }
    expect(names.filter((name) => heroArtCuts(name).includes('banner'))).toEqual(['mercury-retrograde']);
    expect(() => heroArtAlt('solar-eclipse', 'de')).toThrow();
  });

  it('builds a srcset the browser can choose from', () => {
    expect(heroArtSrcset('solar-eclipse', 'wide', 'avif')).toBe(
      '/assets/art/hero/solar-eclipse-wide-960.avif 960w, /assets/art/hero/solar-eclipse-wide-1440.avif 1440w',
    );
    expect(heroArtSrcset('solar-eclipse', 'band', 'webp')).toBe(
      '/assets/art/hero/solar-eclipse-band-780.webp 780w, /assets/art/hero/solar-eclipse-band-1170.webp 1170w',
    );
    expect(heroArtSrcset('mercury-retrograde', 'banner', 'avif')).toBe(
      '/assets/art/hero/mercury-retrograde-banner-1440.avif 1440w, /assets/art/hero/mercury-retrograde-banner-1920.avif 1920w',
    );
    expect(heroArtHeight('banner', 1920)).toBe(640);
    expect(heroArtHeight('banner', 1440)).toBe(480);
  });

  it('is placed only with a listed picture, once per page and language, and every picture has an English page', () => {
    const placements = placementsOfHeroArt();
    const files = new Map<string, number>();
    const seen = new Set<string>();
    for (const { file, name, locale } of placements) {
      files.set(file, (files.get(file) ?? 0) + 1);
      expect(names, file).toContain(name);
      // One page per language: a picture is placed at most once for each, and
      // a shared file serving several languages counts for each of them.
      const key = `${name} ${locale}`;
      expect(seen.has(key), `${key} (${file})`).toBe(false);
      seen.add(key);
    }
    for (const [file, count] of files) expect(count, file).toBe(1);
    for (const name of names) {
      const own = placements.filter((placement) => placement.name === name);
      expect(own.some(({ locale }) => locale === 'en' || locale === 'each'), name).toBe(true);
      // A shared file already serves every language, so no page adds a second copy beside it.
      if (own.filter(({ locale }) => locale === 'each').length > 0) {
        const languages = own.filter(({ locale }) => locale !== 'each' && locale !== 'en');
        expect(languages, name).toEqual([]);
      }
    }
  });

  it('keeps the band room on translated pages wherever Base gives them their own first section', () => {
    const base = readFileSync(join(root, 'src/layouts/Base.astro'), 'utf8');
    const heroArt = readFileSync(join(root, 'src/components/art/HeroArt.astro'), 'utf8');
    const banner = readFileSync(join(root, 'src/components/art/hero-art-banner.css'), 'utf8');
    // Base.astro sets a translated page's first section with a :root:not(:lang(en)) prefix, which outweighs
    // HeroArt's own band rule; HeroArt then needs a twin with the same prefix, or the band covers the headline.
    // The banner's section rule needs the same twin, or the section keeps that padding under the banner.
    if (/:root:not\(:lang\(en\)\) main > :is\(\.section, \.section--tight\):first-child\s*\{[^}]*padding-top/.test(base)) {
      expect(heroArt).toContain(':global(:root:not(:lang(en)) main > :first-child:has(> picture.hero-art))');
      expect(banner).toContain(':root:not(:lang(en)) main > :first-child:has(> picture.hero-art.hero-art--banner)');
    }
    expect(heroArt).toContain(':global(main > :first-child:has(> picture.hero-art))');
    expect(banner).toContain('main > :first-child:has(> picture.hero-art.hero-art--banner)');
  });

  it('keeps the banner layout to its own pictures', () => {
    const heroArt = readFileSync(join(root, 'src/components/art/HeroArt.astro'), 'utf8');
    const banner = readFileSync(join(root, 'src/components/art/hero-art-banner.css'), 'utf8');
    // HeroArt's own stylesheet is inlined in every page with a hero picture: no banner rule may live in it.
    const scoped = /^<style>\n([\s\S]*?)^<\/style>/m.exec(heroArt)?.[1] ?? '';
    expect(scoped).toContain('.hero-art');
    expect(scoped).not.toContain('banner');
    // The banner's stylesheet is inlined only for a banner picture, just before it.
    expect(heroArt).toContain("import bannerCss from './hero-art-banner.css?raw';");
    expect(heroArt).toMatch(/\{banner && <style is:inline set:html=\{bannerCss\}><\/style>\}\n<picture /);
    // Every rule in it names the banner, so no other picture can match one.
    const css = banner.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...css.matchAll(/([^{}]+)\{/g)]
      .map((match) => match[1].trim())
      .filter((prelude) => !prelude.startsWith('@'))
      .flatMap((prelude) => prelude.split(','))
      .map((selector) => selector.trim());
    expect(selectors.length).toBeGreaterThanOrEqual(6);
    for (const selector of selectors) expect(selector).toContain('picture.hero-art.hero-art--banner');
    expect(css).toContain('@media (min-width: 920px)');
    expect(css).toContain('@media (max-width: 919.5px)');
  });
});

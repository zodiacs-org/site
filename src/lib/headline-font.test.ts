import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { create } from 'fontkitten';

/**
 * The headline subset (Base.astro's `headlineFont`): the homepage's EB Garamond
 * 500 subset, preloaded first on the pages that opt in, so the headline's face
 * lands inside font-display: optional's window on a first visit.
 */
const root = process.cwd();
const SUBSET = '/assets/home/eb-garamond-home-500-nav-core.woff2';
const read = (path: string) => readFileSync(join(root, path), 'utf8');

function pagesUsing(prop: string): string[] {
  const found: string[] = [];
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder)) {
      const path = join(folder, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith('.astro') && new RegExp(`^\\s+${prop}\\s*$`, 'm').test(readFileSync(path, 'utf8'))) {
        found.push(path.slice(root.length + 1));
      }
    }
  };
  walk(join(root, 'src/pages'));
  walk(join(root, 'src/components'));
  return found.sort();
}

describe('headline subset', () => {
  const pages = pagesUsing('headlineFont');

  it('is used by the Retrogrades group, and nowhere else yet', () => {
    expect(pages).toEqual([
      'src/pages/full-moon-calendar/index.astro',
      'src/pages/mercury-retrograde/index.astro',
      'src/pages/retrogrades/index.astro',
      'src/pages/saturn-return/index.astro',
    ]);
  });

  it('only goes with the optional faces, never the local tier, so a late font cannot move text', () => {
    for (const page of pages) {
      const base = /<Base\b[\s\S]*?\n>/.exec(read(page))?.[0] ?? '';
      expect(base, page).toMatch(/^\s+stableTypography\s*$/m);
      expect(base, page).not.toMatch(/^\s+localTypography\s*$/m);
    }
  });

  it('is the same file in the preload and in the face, set optional and first in the serif stack', () => {
    const baseLayout = read('src/layouts/Base.astro');
    expect(baseLayout).toContain(`<link rel="preload" href="${SUBSET}" as="font" type="font/woff2" crossorigin fetchpriority="high" />`);
    const tokens = read('src/styles/tokens.css');
    const face = /@font-face\s*\{[^}]*'EB Garamond Headline'[^}]*\}/.exec(tokens)?.[0] ?? '';
    expect(face).toContain(`url('${SUBSET}')`);
    expect(face).toContain('font-display: optional');
    expect(face).toContain('font-weight: 500');
    expect(tokens).toMatch(/:root\[data-stable-typography\]\[data-headline-font\]\s*\{\s*--font-serif: 'EB Garamond Headline', 'EB Garamond Phase1', 'EB Garamond Fallback'/);
  });

  it('holds every character the opted-in headlines print', () => {
    const opened = create(readFileSync(join(root, 'public', SUBSET)));
    // A WOFF2 file holds one font, never a collection.
    if (!('hasGlyphForCodePoint' in opened)) throw new Error(`${SUBSET} opened as a font collection`);
    const font = opened;
    expect(font.familyName).toBe('EB Garamond Medium');
    for (const page of pages) {
      const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(read(page))?.[1];
      expect(h1, page).toBeTruthy();
      // An expression in the headline is a year here, so it needs the digits.
      const text = h1!.replace(/\{[^}]*\}/g, '0123456789').replace(/<[^>]+>/g, '');
      const missing = [...new Set(text)].filter((char) => !font.hasGlyphForCodePoint(char.codePointAt(0)!));
      expect(missing, page).toEqual([]);
    }
  });
});

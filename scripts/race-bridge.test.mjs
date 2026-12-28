// ZOD-427: the quiet Race bridge. Each English sign guide links to its season
// standings in consumer words, and every bridge from the Race into the
// collection says that buying never adds points.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { findConsumerBoundaryViolations } from './consumer-boundary-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');

function ordered(source, needles) {
  let cursor = -1;
  for (const needle of needles) {
    const next = source.indexOf(needle, cursor + 1);
    expect(next, `${needle} follows the previous item`).toBeGreaterThan(cursor);
    cursor = next;
  }
}

describe('Quiet Race bridge (ZOD-427)', () => {
  it('links each English sign guide to its season standings without collection words or script', async () => {
    const guide = await read('src/pages/[sign]/index.astro');
    expect(guide).toContain("const gamesEnabled = (import.meta.env.PUBLIC_ZODIAC_GAMES_ENABLED\n  ?? process.env.PUBLIC_ZODIAC_GAMES_ENABLED) === '1';");
    const start = guide.indexOf('{gamesEnabled && (');
    const line = guide.slice(start, guide.indexOf(')}', start));
    expect(line).toContain('<a href="/race/">See {sign.name} in the seasonal Race<span class="arr" aria-hidden="true">→</span></a>');
    expect(guide).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.guide-race \.arr, \.guide-race a:hover \.arr\s*\{\s*transition: none; transform: none;/u);
    expect(line).not.toMatch(/token|crypto|market|astrofolio|registry|buy|coin|price|<script/iu);
    expect(findConsumerBoundaryViolations(guide, 'src/pages/[sign]/index.astro')).toEqual([]);
  });

  it('says "Buying never adds Race points" beside every Race bridge into the collection', async () => {
    const files = {
      'src/islands/RaceBoard.tsx': await read('src/islands/RaceBoard.tsx'),
      'src/pages/race/index.astro': await read('src/pages/race/index.astro'),
      'src/pages/games/history/index.astro': await read('src/pages/games/history/index.astro'),
    };
    let bridges = 0;
    for (const [file, text] of Object.entries(files)) {
      // A bridge is any link into the collection's wing; the legal disclosure
      // link is not one.
      for (const match of text.matchAll(/href=\{?[`"'](\/(?:astrofolio|registry|terminal|fomo)\/[^`"']*)[`"']\}?/gu)) {
        bridges += 1;
        const after = text.slice(match.index, match.index + 700);
        expect(after, `${file}: ${match[1]}`).toContain('Buying never adds Race points.');
      }
      expect(findConsumerBoundaryViolations(text, file), file).toEqual([]);
    }
    expect(bridges).toBeGreaterThan(0);
    const board = files['src/islands/RaceBoard.tsx'];
    ordered(board, [
      'href={`/registry/${bridgeSign.slug}/`}',
      'Meet {bridgeSign.name} →',
      '<p class="race-board__bridge-note">Buying never adds Race points.</p>',
    ]);
  });
});

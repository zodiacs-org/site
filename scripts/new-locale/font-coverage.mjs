// Which candidate locales the self-hosted fonts can already draw. Reads the
// Latin subsets in public/fonts and checks each candidate's glyph sample.
//   node scripts/new-locale/font-coverage.mjs
//
// A font face is one family, weight and style. Its letters can sit in two
// files, the `-latin-` subset and the `-latin-ext-` subset (the same
// @fontsource family cut twice), so a face covers a glyph when either file
// has it. A candidate is covered when every face draws every sample glyph.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { create } from 'fontkitten';
import { LOCALE_CANDIDATES } from '../../src/lib/locale-candidates/candidates.mjs';

const fontsDir = fileURLToPath(new URL('../../public/fonts/', import.meta.url));

/** `eb-garamond-latin-ext-400-normal.woff2` -> face `eb-garamond-400-normal`. */
function faceOf(name) {
  const match = /^(.+?)-latin(?:-ext)?-(.+)\.woff2$/u.exec(name);
  return match ? `${match[1]}-${match[2]}` : null;
}

export function fontCoverage() {
  const faces = new Map();
  for (const name of readdirSync(fontsDir)) {
    const face = faceOf(name);
    if (!face) continue;
    const files = faces.get(face) ?? [];
    files.push(create(readFileSync(`${fontsDir}${name}`)));
    faces.set(face, files);
  }
  return Object.fromEntries(LOCALE_CANDIDATES.map(({ code, glyphSample }) => {
    const missing = [...faces]
      .filter(([, files]) => [...glyphSample].some((ch) => !files.some((font) => font.hasGlyphForCodePoint(ch.codePointAt(0)))))
      .map(([face]) => face);
    return [code, { covered: missing.length === 0, missingIn: missing }];
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const coverage = fontCoverage();
  for (const [code, { covered, missingIn }] of Object.entries(coverage)) {
    console.log(`${code}: ${covered ? 'covered by the current fonts' : `missing glyphs in ${missingIn.length} font faces`}`);
  }
  // `--require tr` fails when a named candidate is not covered, so a locale
  // that has moved on to its foundation step cannot lose its fonts unnoticed.
  const flag = process.argv.indexOf('--require');
  const required = flag >= 0 ? (process.argv[flag + 1] ?? '').split(',').filter(Boolean) : [];
  const uncovered = required.filter((code) => !coverage[code]?.covered);
  if (uncovered.length) {
    console.error(`font-coverage: required locale(s) not covered: ${uncovered.join(', ')}`);
    process.exitCode = 1;
  }
}

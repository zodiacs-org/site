// Bundles the Zodiac Cup and the thesis graphic of /astrofolio/ to
// public/assets/zodiac-cup.js and public/assets/zodiac-cup.css.
//
//   node scripts/build-zodiac-cup.mjs
//
// Source: src/zodiac-cup/ plus the Cup's rules in scripts/zodiac-cup-lib.mjs.
// No scores are baked in, so the daily job never touches these two files; the
// scores reach the page through scripts/zodiac-cup-page.mjs. The output ships
// committed and is re-run by the CI drift job.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import * as esbuild from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const banner = '/* Generated from src/zodiac-cup/ by scripts/build-zodiac-cup.mjs — do not edit directly. */';
const shared = { minify: true, charset: 'utf8', legalComments: 'none', target: ['es2021', 'chrome100', 'firefox100', 'safari15'] };

await Promise.all([
  esbuild.build({
    ...shared,
    entryPoints: [resolve(root, 'src/zodiac-cup/index.mjs')],
    outfile: resolve(root, 'public/assets/zodiac-cup.js'),
    bundle: true,
    format: 'esm',
    banner: { js: banner },
  }),
  esbuild.build({
    ...shared,
    entryPoints: [resolve(root, 'src/zodiac-cup/styles.css')],
    outfile: resolve(root, 'public/assets/zodiac-cup.css'),
    bundle: true,
    external: ['/assets/*', '/fonts/*'],
    banner: { css: banner },
  }),
]);

for (const file of ['zodiac-cup.js', 'zodiac-cup.css']) {
  const { length } = await readFile(resolve(root, 'public/assets', file));
  process.stdout.write(`zodiac-cup: wrote assets/${file} (${length} bytes)\n`);
}

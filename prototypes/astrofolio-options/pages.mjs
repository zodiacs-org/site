import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PAGE = fileURLToPath(new URL('../../public/astrofolio/index.html', import.meta.url));

export async function bundle(file) {
  const { outputFiles } = await build({
    entryPoints: [join(HERE, file)], bundle: true, write: false, format: 'esm', target: 'es2022',
    external: ['/assets/*', '/fonts/*'], logLevel: 'silent',
  });
  return outputFiles[0].text;
}

export async function page(option) {
  const html = await readFile(PAGE, 'utf8');
  return html
    .replace('<head>', '<head><meta name="robots" content="noindex">')
    .replace('</head>', `<link rel="stylesheet" href="/options/${option}.css"></head>`)
    .replace('</body>', `<script type="module" src="/options/${option}.mjs"></script></body>`);
}

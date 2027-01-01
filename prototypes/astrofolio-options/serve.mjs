/**
 * Three directions for /astrofolio/ below its opening film. Prototypes, never
 * part of the site's build: each page is the real public/astrofolio/ with its
 * lower sections hidden and one option put in their place.
 *
 *   node prototypes/astrofolio-options/serve.mjs   then open
 *   http://localhost:4392/yours/  /ring/  /atlas/
 */
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const PORT = Number(process.env.PORT ?? 4392);
const OPTIONS = ['yours', 'ring', 'atlas'];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2',
};

async function bundle(file) {
  const { outputFiles } = await build({
    entryPoints: [join(HERE, file)], bundle: true, write: false, format: 'esm', target: 'es2022',
    external: ['/assets/*', '/fonts/*'], logLevel: 'silent',
  });
  return outputFiles[0].text;
}

async function page(option) {
  const html = await readFile(join(PUBLIC, 'astrofolio/index.html'), 'utf8');
  return html
    .replace('<head>', '<head><meta name="robots" content="noindex">')
    .replace('</head>', `<link rel="stylesheet" href="/options/${option}.css"></head>`)
    .replace('</body>', `<script type="module" src="/options/${option}.mjs"></script></body>`);
}

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
  const send = (type, body) => response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  try {
    const option = OPTIONS.find((name) => path === `/${name}/`);
    if (path === '/') return response.writeHead(302, { location: '/yours/' }).end();
    if (option) return send(TYPES['.html'], await page(option));
    if (path.startsWith('/options/')) return send(TYPES[extname(path)], await bundle(path.slice(9)));
    const file = join(PUBLIC, path, path.endsWith('/') ? 'index.html' : '');
    if (!file.startsWith(PUBLIC)) throw new Error('outside');
    const { size } = await stat(file);
    const range = /^bytes=(\d+)-(\d*)$/u.exec(request.headers.range ?? '');
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Number(range[2]) : size - 1;
      response.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'accept-ranges': 'bytes' });
      return createReadStream(file, { start, end }).pipe(response);
    }
    response.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
    return createReadStream(file).pipe(response);
  } catch (error) {
    return response.writeHead(404, { 'content-type': 'text/plain' }).end(path.startsWith('/options/') ? String(error) : 'Not found');
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}/yours/`));

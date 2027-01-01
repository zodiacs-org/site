/**
 * Three directions for /astrofolio/ below its opening film. Prototypes, never
 * part of the site's build: each page is the real public/astrofolio/ with its
 * lower sections hidden and one option put in their place.
 *
 *   node prototypes/astrofolio-options/serve.mjs   then open
 *   http://localhost:4392/yours/  /ring/  /atlas/
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle, page } from './pages.mjs';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const PORT = Number(process.env.PORT ?? 4392);
const OPTIONS = ['yours', 'ring', 'atlas'];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.woff2': 'font/woff2',
};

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

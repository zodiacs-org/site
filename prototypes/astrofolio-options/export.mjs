/**
 * Writes the three options as a plain static site in site/, for the private
 * link. Pictures and film go to site/__cursor/assets, which git ignores and
 * the publish step uploads by itself.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle, page } from './pages.mjs';

const PUBLIC = fileURLToPath(new URL('../../public/', import.meta.url));
const SITE = fileURLToPath(new URL('./site/', import.meta.url));
const MEDIA = join(SITE, '__cursor/assets');
const CODE = ['app.js', 'zodiac-cup.js', 'zodiac-cup.css', 'site-footer.css', 'vendor/react-18.3.1.production.min.js', 'vendor/react-dom-18.3.1.production.min.js'];

const moved = (text) => text
  .replace(/\/assets\/([\w./-]+?\.(?:js|css))(?![\w.])/gu, '/code/$1')
  .replaceAll('/assets/', '/__cursor/assets/')
  .replaceAll('/fonts/', '/__cursor/assets/fonts/');
const write = async (file, text) => { await mkdir(dirname(join(SITE, file)), { recursive: true }); await writeFile(join(SITE, file), text); };

// Everything outside the three options lives on the real site.
const HOME = `<script>addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.origin!==location.origin||/^\\/(yours|ring|atlas)\\/$/.test(a.pathname))return;if(a.pathname===location.pathname)return;e.preventDefault();open('https://zodiacs.org'+a.pathname+a.search+a.hash,'_blank','noopener')},true)</script>`;

await rm(SITE, { recursive: true, force: true });
for (const option of ['yours', 'ring', 'atlas']) {
  const html = moved((await page(option)).replace('</body>', `${HOME}</body>`)).replaceAll(`/options/${option}.mjs`, `/options/${option}.js`);
  await write(`${option}/index.html`, html);
  await write(`options/${option}.js`, moved(await bundle(`${option}.mjs`)));
  await write(`options/${option}.css`, moved(await bundle(`${option}.css`)));
}
await write('index.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>Astrofolio options</title><meta http-equiv="refresh" content="0;url=/yours/"><a href="/yours/">Open the options</a></html>\n');
for (const file of CODE) await write(`code/${file}`, moved(await readFile(join(PUBLIC, 'assets', file), 'utf8')));
await write('cursor-app.json', `${JSON.stringify({ assets: '__cursor/assets' }, null, 2)}\n`);

const film = (await readdir(join(PUBLIC, 'assets/zodiac-cup/v1/film'))).filter((file) => file.startsWith('pisces') || file.startsWith('aries'));
const media = [
  'sculptures', 'fomo', 'constellations', 'zodiac-icons', 'badges', 'venues/fomo-official.svg', 'guide-avatar.webp',
  'astrofolio/merch', 'astrofolio/v2/zodiac-ring-192.png', 'astrofolio/v2/leo', 'zodiac-cup/v1/trophy', 'data/zodiac-cup.v1.json',
  ...film.map((file) => `zodiac-cup/v1/film/${file}`),
];
for (const file of media) await cp(join(PUBLIC, 'assets', file), join(MEDIA, file), { recursive: true });
await cp(join(PUBLIC, 'fonts'), join(MEDIA, 'fonts'), { recursive: true });

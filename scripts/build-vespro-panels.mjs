// Encode the C++ studio exports. See CARD-ART.md for the master layout.
// node scripts/build-vespro-panels.mjs <masters>, then build-sign-art-avif.mjs
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { SIGN_ORDER } from './sign-data.mjs';
import { buildCardArt } from './build-card-art.mjs';

const root = resolve(import.meta.dirname, '../public/assets');
if (!process.argv[2]) throw Error('Expected a Vespro master directory');
const file = (id) => resolve(process.argv[2], id + '.png');
const PHONE_PAINTING_MAX_BYTES = 33_000;

async function encode(name, width, target, quality, ceiling = Infinity, daylight = false) {
  const original = sharp(file(name));
  const meta = await original.metadata();
  const size = name.endsWith('-dial') ? [1800, 956] : /-(figure|card)$/.test(name) ? [1440, 960] : [1800, 1200];
  if (meta.width !== size[0] || meta.height !== size[1]) throw Error('Bad panel size for ' + name);
  const image = original.resize(width);
  if (daylight) image.modulate({ brightness: 1.18, saturation: 0.92 }).linear(0.91, 20);
  for (; quality >= 38; quality -= 2) {
    const bytes = await image.clone().webp({ quality, effort: 5, smartSubsample: true }).toBuffer();
    if (bytes.length <= ceiling) {
      await writeFile(resolve(root, target + '.webp'), bytes);
      return;
    }
  }
  throw Error(target + ' exceeds its byte budget');
}

for (const sign of SIGN_ORDER) {
  await encode(sign, 1200, 'sign-art/' + sign + '-1200', 90);
  await encode(sign, 720, 'sign-art/' + sign + '-720', 80, PHONE_PAINTING_MAX_BYTES);
  await encode(sign, 720, 'card-art/' + sign + '-light-720', 80, 46_000, true);
  await encode(sign + '-card', 720, 'sign-card/' + sign + '-720', 82, 38_000);
  await encode(sign + '-dial', 900, 'sign-card/' + sign + '-dial-900', 82, 65_000);
  await encode(sign + '-figure', 720, 'sign-card/' + sign + '-figure-720', 91, 45_000);
  console.log(sign);
}
for (const [width, suffix, limit] of [[720, '-small', 20480], [1600, '', 84000]]) {
  for (let q = 54; ; q -= 2) {
    if (q < 24) throw Error('Band exceeds budget');
    const bytes = await sharp(file('band')).resize(width).avif({quality: q, effort: 5}).toBuffer();
    if (bytes.length <= limit) {
      await writeFile(resolve(root, 'hero/vespro-band' + suffix + '-v7.avif'), bytes);
      break;
    }
  }
}
await buildCardArt({ signsOnly: true });

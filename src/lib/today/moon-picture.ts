// The Moon of the edition's day, drawn at build time by the code that lights
// it in the browser (./moon-face.js), so Today's first paint has it.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import publication from '../../data/daily-publication.json';
import { bodyLongitude } from '../engine/full';
import { FACE_SIZE, FACE_URL, FINE_SIZE, FINE_URL, moonPainter } from './moon-face.js';

/** The page's picture, or the one twice as fine for the large Moon on a sharp wide screen. */
export async function moonPicture(fine: boolean): Promise<Response> {
  const [size, url] = fine ? [FINE_SIZE, FINE_URL] : [FACE_SIZE, FACE_URL];
  const noon = new Date(`${publication.date}T12:00:00.000Z`);
  const face = await sharp(await readFile(join(process.cwd(), 'public', url))).greyscale().raw().toBuffer();
  const pixels = new Uint8ClampedArray(size * size * 4);
  moonPainter(face, 1, 1, size)(pixels, bodyLongitude('Moon', noon) - bodyLongitude('Sun', noon));
  const picture = await sharp(pixels, { raw: { width: size, height: size, channels: 4 } })
    .webp({ quality: 72, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/webp' } });
}

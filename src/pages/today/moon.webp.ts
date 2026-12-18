// The Moon of the edition's day, drawn at build time by the code that lights
// it in the browser (src/lib/today/moon-face.js), so Today's first paint has it.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import publication from '../../data/daily-publication.json';
import { bodyLongitude } from '../../lib/engine/full';
import { FACE_SIZE, FACE_URL, moonPainter } from '../../lib/today/moon-face.js';

export const prerender = true;

export const GET: APIRoute = async () => {
  const noon = new Date(`${publication.date}T12:00:00.000Z`);
  const face = await sharp(await readFile(join(process.cwd(), 'public', FACE_URL))).greyscale().raw().toBuffer();
  const pixels = new Uint8ClampedArray(FACE_SIZE * FACE_SIZE * 4);
  moonPainter(face, 1)(pixels, bodyLongitude('Moon', noon) - bodyLongitude('Sun', noon));
  const picture = await sharp(pixels, { raw: { width: FACE_SIZE, height: FACE_SIZE, channels: 4 } })
    .webp({ quality: 72, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/webp' } });
};

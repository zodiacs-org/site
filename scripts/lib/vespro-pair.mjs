import { readFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { PAIR_SLUGS } from '../../src/lib/og-art-cards.mjs';

export async function checkSignArtCache(dir) {
  await Promise.all(PAIR_SLUGS.map(slug => access(resolve(dir, 'pair', slug + '.png'))));
}

export async function composePairArt(slug, dir) {
  if (!PAIR_SLUGS.includes(slug)) throw new Error('Unknown sign pair ' + slug);
  const png = await readFile(resolve(dir, 'pair', slug + '.png'));
  const { format, width, height } = await sharp(png).metadata();
  if (format !== 'png' || width !== 1488 || height !== 992) throw new Error('Wrong master size for ' + slug);
  return { png };
}

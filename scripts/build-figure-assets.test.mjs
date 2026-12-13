// The texture tiers scripts/build-figure-assets.mjs bakes. libvips encodes are
// not byte-stable across platforms, so the tiers are held to invariants, not
// bytes: every sign at every tier, square at the tier's size with alpha, and
// the phone tier the hero plate at three quarters, lighter than the hero.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { HERO_SIZE, PHONE_SIZE, ROW_SIZE, TEXTURE_TIERS, visibleBounds } from './build-figure-assets.mjs';
import { SIGN_ORDER } from './sign-data.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const textures = resolve(root, 'public/assets/sculptures');
const texture = (size, sign) => resolve(textures, String(size), `${sign}.webp`);

/** Edges of everything not fully transparent, right and bottom exclusive. */
async function edges(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = visibleBounds(data, info);
  return { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height };
}

describe('sculpture texture tiers', () => {
  it('cuts the row, phone and hero tiers from one hero plate', () => {
    expect(TEXTURE_TIERS.map(({ size }) => size)).toEqual([HERO_SIZE, PHONE_SIZE, ROW_SIZE]);
    expect(ROW_SIZE).toBe(HERO_SIZE / 2);
    expect(PHONE_SIZE).toBe((HERO_SIZE * 3) / 4);
    // The phone tier stands in for the hero, so it keeps the hero's encode.
    const [hero, phone] = TEXTURE_TIERS;
    expect(phone).toMatchObject({ quality: hero.quality, alphaQuality: hero.alphaQuality });
  });

  it('lists every tier and sign in the manifest', async () => {
    const manifest = JSON.parse(await readFile(resolve(textures, 'manifest.json'), 'utf8'));
    expect(manifest).toEqual({
      version: 1,
      source: 'public/assets/nuggets',
      sizes: [ROW_SIZE, PHONE_SIZE, HERO_SIZE],
      signs: SIGN_ORDER,
    });
  });

  it('holds every sign at every tier, square at the tier size, with alpha', async () => {
    for (const { size } of TEXTURE_TIERS) {
      // macOS writes ._ metadata beside files on some volumes; git ignores it.
      const names = (await readdir(resolve(textures, String(size)))).filter((name) => !name.startsWith('._'));
      expect(names.sort(), `${size}`).toEqual(SIGN_ORDER.map((sign) => `${sign}.webp`).sort());
      for (const sign of SIGN_ORDER) {
        const { format, width, height, hasAlpha } = await sharp(texture(size, sign)).metadata();
        expect({ format, width, height, hasAlpha }, `${size}/${sign}`)
          .toEqual({ format: 'webp', width: size, height: size, hasAlpha: true });
      }
    }
  });

  it('keeps the phone tier the hero at three quarters, and lighter than it', async () => {
    let heroBytes = 0;
    let phoneBytes = 0;
    for (const sign of SIGN_ORDER) {
      const [hero, phone] = await Promise.all([edges(texture(HERO_SIZE, sign)), edges(texture(PHONE_SIZE, sign))]);
      for (const side of ['left', 'top', 'right', 'bottom']) {
        expect(Math.abs(phone[side] - (hero[side] * 0.75)), `${sign} ${side}`).toBeLessThanOrEqual(2);
      }
      const [heroFile, phoneFile] = await Promise.all([stat(texture(HERO_SIZE, sign)), stat(texture(PHONE_SIZE, sign))]);
      expect(phoneFile.size, sign).toBeLessThan(heroFile.size);
      heroBytes += heroFile.size;
      phoneBytes += phoneFile.size;
    }
    // 62.6% of the hero's bytes when the tier was first baked (2026-12-07).
    expect(phoneBytes / heroBytes).toBeLessThan(0.7);
  }, 60_000);
});

import { readdir, readFile, stat } from 'node:fs/promises';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { CARD_ART_PHOTOS, CARD_ART_WHEELS, PHOTO_BUDGET, SHARE_ART } from './build-card-art.mjs';

/**
 * The assistant cards' own pieces since 0.7.0 (DESIGN.md, "Assistant Cards", Artwork): photographs and chart
 * wheels in public/assets/card-art/photo/. A card loads its piece over the network inside a chat, so each one is
 * a fixed size and stays within a weight; every piece a panel names exists; and no panel or share image still
 * names a brass piece.
 */
const root = new URL('../', import.meta.url);
const PIECES = [...CARD_ART_PHOTOS, ...CARD_ART_WHEELS];
const PANELS = ['features', 'occasions', 'readings', 'readings-sky-events'];

it('keeps every piece at 1200 x 800, within its weight, with a share copy', async () => {
  expect(PIECES).toHaveLength(12);
  for (const key of PIECES) {
    const file = new URL(`public/assets/card-art/photo/${key}-1200.webp`, root);
    const { width, height, format } = await sharp(file.pathname).metadata();
    expect([key, format, width, height]).toEqual([key, 'webp', 1200, 800]);
    expect((await stat(file)).size, `${key} weighs at most ${PHOTO_BUDGET} bytes`).toBeLessThanOrEqual(PHOTO_BUDGET);
    const share = await sharp(new URL(`public/assets/card-art/share/photo-${key}-1200.jpg`, root).pathname).metadata();
    expect([key, share.format, share.width, share.height]).toEqual([key, 'jpeg', 1200, 800]);
  }
});

it('names only pieces that exist in the panels, with no daylight twin and no brass piece', async () => {
  const named = new Set();
  for (const panel of PANELS) {
    // The module holds the panel as one JSON string, so its quotes are escaped.
    const html = (await readFile(new URL(`integrations/generated/${panel}.mjs`, root), 'utf8')).replaceAll('\\"', '"');
    expect(html, `${panel} names no brass piece`).not.toMatch(/(?:wedding|sky-calendar|milestones|twins)-hero/u);
    const keys = [...html.matchAll(/zodiacs\.org\/assets\/card-art\/photo\/([a-z-]+)-1200\.webp/gu)].map((match) => match[1]);
    expect(keys.length, `${panel} shows at least one piece`).toBeGreaterThan(0);
    for (const key of keys) { expect(PIECES, `${panel}: ${key}`).toContain(key); named.add(key); }
    expect(html).not.toMatch(/card-art\/photo\/[a-z-]+-light/u);
    // The light theme's frame for a dark picture travels with the panel.
    expect(html).toContain('[src*="/card-art/photo/"]');
  }
  expect([...named].sort()).toEqual([...PIECES].sort());
});

it('draws the share images from the same pieces', async () => {
  const source = await readFile(new URL('src/server/result-preview.ts', root), 'utf8');
  expect(source).not.toMatch(/(?:wedding|sky-calendar|milestones|twins)-hero/u);
  for (const key of ['wedding', 'sky-calendar', 'chart-twins', 'milestones', 'retrograde', 'mercury-retrograde']) expect(source).toContain(`public/assets/card-art/share/photo-${key}-1200.jpg`);
});

it('keeps the retired October illustrations out of the artwork library and card builds', async () => {
  const retired = /^(?:birth-chart-astrolabe|birthday-sundial|element-(?:air|earth|fire|water)|learn-atlas|pocket-orrery|profile-invitation|profile-keepsake|rising-horizon|today-orrery|tools-lens|(?:wedding|sky-calendar|milestones|twins)-hero)(?:-light)?-\d+\./u;
  for (const path of ['art', 'card-art', 'card-art/panel', 'card-art/share']) {
    const files = await readdir(new URL(`public/assets/${path}/`, root));
    expect(files.filter((file) => retired.test(file)), path).toEqual([]);
  }
  for (const [, path] of SHARE_ART) {
    expect(path.split('/').at(-1)).not.toMatch(retired);
    expect((await stat(new URL(path, root))).isFile(), path).toBe(true);
  }
});

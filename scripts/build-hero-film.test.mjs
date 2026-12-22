import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

// Vespro v7 is built with scripts/build-vespro.mjs from the approved C++ render.
// The active homepage hero film, v6 (the film of 2026-12-09 with the Cancer circle's
// glyph laid level), and its posters, written by scripts/build-hero-film.mjs
// (see CLAUDE.md, "Generated vs source").
const root = resolve(import.meta.dirname, '..');
const dir = resolve(root, 'public/assets/hero');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

/** Each poster with its size and a byte budget near the poster it replaces. */
const POSTERS = [
  ['zodiacs-hero-poster-v7.avif', 1296, 1080, 'av1', 60 * 1024],
  ['zodiacs-hero-poster-mobile-v7.avif', 1296, 1080, 'av1', 68 * 1024],
  ['zodiacs-hero-poster-mobile-narrow-v7.avif', 1296, 1080, 'av1', 50 * 1024],
  ['zodiacs-hero-poster-ru-v7.avif', 1152, 960, 'av1', 48 * 1024],
  ['zodiacs-hero-poster-ru-mobile-v7.avif', 768, 640, 'av1', 33 * 1024],
  ['zodiacs-hero-poster-v6.avif', 1600, 900, 'av1', 60 * 1024],
  ['zodiacs-hero-poster-mobile-v6.avif', 1440, 1080, 'av1', 68 * 1024],
  ['zodiacs-hero-poster-mobile-narrow-v6.avif', 970, 1080, 'av1', 50 * 1024],
  // The Russian pair keeps the budgets scripts/check-i18n-r2-ru.mjs holds it to.
  ['zodiacs-hero-poster-ru-v6.avif', 1440, 810, 'av1', 48 * 1024],
  ['zodiacs-hero-poster-ru-mobile-v6.avif', 420, 810, 'av1', 33 * 1024],
  ['zodiacs-hero-poster-v6.jpg', 1600, 900, null, 220 * 1024],
  // /today/'s phone band: the whole frame, near the 18 KB of the earlier poster it replaces there.
  ['zodiacs-hero-poster-small-v6.avif', 720, 405, 'av1', 20 * 1024],
];

/** The two releases: the sample entry they carry and a byte budget near the earlier film's. */
const FILMS = [
  ['zodiacs-hero-v7.mp4', 'avc1', 2.6 * 1024 * 1024, 960, 800, 83.3],
  ['zodiacs-hero-v7-av1.mp4', 'av01', 1.7 * 1024 * 1024, 960, 800, 83.3],
  ['zodiacs-hero-v6.mp4', 'avc1', 2.6 * 1024 * 1024, 1920, 1080, 10],
  ['zodiacs-hero-v6-av1.mp4', 'av01', 1.7 * 1024 * 1024, 1920, 1080, 10],
];

/** The earlier hero files stay published, byte for byte, for every page and card that still uses them. */
const EARLIER = {
  'zodiacs-hero.mp4': '5abe5b532d6d2100b75ad37c98215a96a8f3f62e996dcf9303103d6e4fcc2d9b',
  'zodiacs-hero-av1.mp4': 'dac070bf870b3e20e3a76997b5a3c41e3745f532bb98f730267e776cb6454389',
  'zodiacs-hero-poster.avif': '7b21f94cafdc7ef1eda0b0603cd2c2e8562eb729caa48f95ac8ddd0b32b45d7b',
  'zodiacs-hero-poster.jpg': '36135527b0dc5aea8d123e8e6901dd30830b11e7236701c7ab8db9bcceafb802',
  'zodiacs-hero-poster-mobile.avif': '9e2b7597d80e690f2cb5d2a13360f72ea6a0b13f00dee717f98ecfd9b797e9ca',
  'zodiacs-hero-poster-mobile-v4.avif': '62cefe2cff03f5b6e5060947e0c98db707cf1252db0ed472b41bf30ced5e0012',
  'zodiacs-hero-poster-mobile-narrow-v4.avif': '1805acd217f10570baacf0b772cd8ee606cdd88c2571cef4171cf7f4cd0608e1',
  'zodiacs-hero-poster-ru.avif': 'a87435ce7a1390500b5a61c5246ddc061c9960e6f7d859ca1d8023347ada4c7d',
  'zodiacs-hero-poster-ru-mobile.avif': '609a5902ddd0f525c0d968b402c67fbb778a92107430cc53b3bfb7e8d6d12381',
  // v5, the film approved on 2026-12-09 with the Cancer glyph as generated.
  'zodiacs-hero-v5.mp4': 'a94036edbf600775511068e33de52009fad6368f36e939b1e5dcbc17f87ab726',
  'zodiacs-hero-v5-av1.mp4': '5af93b91118e8df18be479d5553e46f752cb359c1f32a7676c02f3bcac69259f',
  'zodiacs-hero-poster-v5.avif': '088299b586bea53ac092740f3a696207ae55f8638d0854cb7ec5a4ed90a654b0',
  'zodiacs-hero-poster-v5.jpg': 'a153d1c4c769fbb90551b6c812cd5956b2e78f951eaadf74f4b4bf6daecc3b52',
  'zodiacs-hero-poster-mobile-v5.avif': '67166fdaea91ecf8f4bb9b0907da866d0441d0d93f0ba10f4bf11d4986b58a38',
  'zodiacs-hero-poster-mobile-narrow-v5.avif': 'efab64950d2f83c2d00e3e249586137fc4a5319008a997b28d16fb13fd2e75ab',
  'zodiacs-hero-poster-ru-v5.avif': 'b68e53cf450f57d3d5345d22ce543b9e0b1223a17d5c14dae16d39a3f6be16f5',
  'zodiacs-hero-poster-ru-mobile-v5.avif': '3ff6b8ae12220d536c86b7f04998488d8d505db085c3314498f855a0ea794cda',
};

/** Top-level MP4 boxes, in order. */
function boxes(bytes) {
  const out = [];
  for (let at = 0; at + 8 <= bytes.length;) {
    const size = bytes.readUInt32BE(at);
    out.push(bytes.toString('latin1', at + 4, at + 8));
    if (size < 8) break;
    at += size;
  }
  return out;
}

describe('homepage hero films v6 and v7', () => {
  it('publishes every poster at its size, within its budget', async () => {
    for (const [name, width, height, compression, budget] of POSTERS) {
      const file = resolve(dir, name);
      const meta = await sharp(file).metadata();
      expect([meta.width, meta.height], name).toEqual([width, height]);
      if (compression) expect(meta.compression, name).toBe(compression);
      expect(readFileSync(file).length, name).toBeLessThanOrEqual(budget);
    }
  });

  it('cuts the phone posters from the middle of the same frame', async () => {
    // The narrow cut is the middle 970 pixels of the 4:3 cut, both 1080 tall.
    const narrow = await sharp(resolve(dir, 'zodiacs-hero-poster-mobile-narrow-v6.avif')).removeAlpha().raw().toBuffer();
    const middle = await sharp(resolve(dir, 'zodiacs-hero-poster-mobile-v6.avif'))
      .extract({ left: 235, top: 0, width: 970, height: 1080 }).removeAlpha().raw().toBuffer();
    let sum = 0;
    for (let i = 0; i < narrow.length; i++) sum += Math.abs(narrow[i] - middle[i]);
    expect(sum / narrow.length).toBeLessThan(4);
  });

  it('publishes each film at its full duration and size, ready to stream, within budget', () => {
    for (const [name, entry, budget, width, height, duration] of FILMS) {
      const bytes = readFileSync(resolve(dir, name));
      expect(bytes.length, name).toBeLessThanOrEqual(budget);
      const top = boxes(bytes);
      expect(top).toContain('moov');
      expect(top.indexOf('moov'), `${name} moov before mdat`).toBeLessThan(top.indexOf('mdat'));
      // The sample entry in stsd; 'avc1' also appears among ftyp's brands.
      const sample = bytes.indexOf(entry, bytes.indexOf('stsd', 0, 'latin1'), 'latin1');
      expect(sample, `${name} ${entry}`).toBeGreaterThan(0);
      expect([bytes.readUInt16BE(sample + 28), bytes.readUInt16BE(sample + 30)], name).toEqual([width, height]);
      const mvhd = bytes.indexOf('mvhd', 0, 'latin1');
      const seconds = bytes.readUInt32BE(mvhd + 20) / bytes.readUInt32BE(mvhd + 16);
      expect(seconds, name).toBeCloseTo(duration, 1);
    }
  });

  it('shows the zodiac clock on every homepage', () => {
    for (const path of ['src/pages/index.astro', 'src/components/localized/LocalizedHome.astro', 'src/components/localized/RuHomeHero.astro']) {
      const source = read(path);
      expect(source, path).toContain('data-src="/assets/hero/zodiacs-hero-v6-av1.mp4"');
      expect(source, path).toContain('data-src="/assets/hero/zodiacs-hero-v6.mp4"');
      expect(source, path).not.toContain('-v7.mp4');
      expect(source, path).not.toMatch(/\/assets\/hero\/zodiacs-hero(?:-v5)?(?:-av1)?\.mp4/u);
      expect(source, path).not.toMatch(/\/assets\/hero\/zodiacs-hero-poster(?:-mobile(?:-narrow)?-v4|-ru(?:-mobile)?)?\.avif/u);
      expect(source, path).not.toMatch(/\/assets\/hero\/zodiacs-hero-poster(?:-mobile(?:-narrow)?|-ru(?:-mobile)?)?-v5\.(?:avif|jpg)/u);
    }
    const head = read('src/components/localized/LocalizedHomeHead.astro');
    for (const name of ['zodiacs-hero-poster-v6', 'zodiacs-hero-poster-mobile-v6', 'zodiacs-hero-poster-mobile-narrow-v6', 'zodiacs-hero-poster-ru-v6', 'zodiacs-hero-poster-ru-mobile-v6']) {
      expect(head).toContain(`/assets/hero/${name}.avif`);
    }
    // Keep the retired posters out of preload hints and translated copy.
    for (const path of ['src/components/localized/LocalizedHomeHead.astro', 'src/components/localized/home-copy.ts']) {
      expect(read(path), path).not.toMatch(/\/assets\/hero\/zodiacs-hero[-a-z]*-v[57][-a-z0-9]*\.(?:mp4|avif|jpg)/u);
    }
  });

  it('matches the sunrise on Today to the preload for each viewport', () => {
    for (const [path, sizes] of [
      ['src/components/localized/LocalizedToday.astro', [[720, 'max-width: 760px'], [1200, 'min-width: 761px']]],
    ]) {
      const source = read(path);
      for (const [width, media] of sizes) {
        const image = `/assets/art/today-sunrise-${width}.webp`;
        expect(source, path).toContain(`url('${image}')`);
        expect(source, path).toContain(`type="image/webp" href="${image}" media="(${media})"`);
      }
      expect(source, path).not.toContain('/assets/hero/');
    }
    // The English page opens with the Moon instead, at every width (src/components/TodayMoon.astro).
    const today = read('src/pages/today/index.astro');
    expect(today).not.toContain('today-sunrise');
    // The browser asks for one of the two: the finer one on a sharp wide screen.
    expect(today).toContain("type=\"image/webp\" href={moonPicture} media={`not all and ${FINE_MOON_MEDIA.replace('screen and ', '')}`} fetchpriority=\"high\"");
    expect(today).toContain('type="image/webp" href={moonPictureFine} media={FINE_MOON_MEDIA} fetchpriority="high"');
  });

  it('uses chart art at the chart invitations and specific artwork for each home card', () => {
    const art = read('src/components/art/PillarArt.astro');
    expect(art).toContain("['pisces', 'leo', 'libra']");
    expect(art).toContain("artSrc('tools-armillary')");
    expect(art).toContain('/assets/art/hero/group-charts-wheels-band-780.avif');
    expect(art).toContain('signArtSrc(slug, 720)');
    expect(art).toContain('signName(slug, locale)');
    expect(read('src/components/localized/LocalizedHome.astro')).toContain('<PillarArt kind="learn" locale={locale} />');
    expect(read('src/pages/learn/index.astro')).toContain('/assets/art/hero/chart-of-the-day-wheel-wide-960.avif');
    for (const path of ['src/pages/index.astro', 'src/components/localized/LocalizedHome.astro']) {
      const source = read(path);
      expect(source, path).toContain('birth-chart-closing-wheel');
      for (const kind of ['learn', 'calculate', 'keep']) {
        expect(source, path).toContain(`<PillarArt kind="${kind}"`);
      }
    }
  });

  it('leaves the earlier hero files published', () => {
    for (const [name, sha256] of Object.entries(EARLIER)) {
      expect(createHash('sha256').update(readFileSync(resolve(dir, name))).digest('hex'), name).toBe(sha256);
    }
  });
});

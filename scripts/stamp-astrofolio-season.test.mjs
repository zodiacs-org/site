import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { stampAstrofolioSeason } from './stamp-astrofolio-season.mjs';
import { recordIn, regionOf } from './zodiac-cup-page.mjs';

const registry = JSON.parse(await readFile(new URL('../public/registry/zodiacs.registry.json', import.meta.url), 'utf8'));

describe('Astrofolio build-season stamp', () => {
  it('selects one seasonal identity package across icons, manifest and lockup, and keeps the evergreen share card', () => {
    const card = 'https://zodiacs.org/assets/og/astrofolio/v6/faces.jpg';
    const source = [
      '<link rel="icon" href="/assets/astrofolio/v1/leo/favicon.svg" />',
      '<link rel="manifest" href="/assets/astrofolio/v1/leo/astrofolio.webmanifest" />',
      `<meta property="og:image" content="${card}" />`,
      `<meta name="twitter:image" content="${card}" />`,
      `<script type="application/ld+json">{"image":"${card}"}</script>`,
      '<img src="/assets/astrofolio/v1/leo/icon-192.png" alt="">',
      '<img src="/assets/astrofolio/v2/zodiac-ring-192.png" alt="">',
      '<strong data-astrofolio-season-name style="--season-hue:#E0A9B4">Leo</strong> Season',
    ].join('\n');
    const stamped = stampAstrofolioSeason(source, 'virgo');
    expect(stamped).not.toContain('/leo/');
    expect(stamped.match(/\/assets\/astrofolio\/v2\/virgo\//gu)).toHaveLength(3);
    expect(stamped.split(card)).toHaveLength(4);
    expect(stamped).not.toContain('/assets/og/astrofolio/v4/');
    expect(stamped).toContain('/assets/astrofolio/v2/zodiac-ring-192.png');
    expect(stamped).toContain('style="--season-hue:#B7D9B0">Virgo</strong> Season');

    const restamped = stampAstrofolioSeason(stamped, 'libra');
    expect(restamped).not.toContain('/virgo/');
    expect(restamped.match(/\/assets\/astrofolio\/v2\/libra\//gu)).toHaveLength(3);
    expect(restamped.split(card)).toHaveLength(4);
    expect(restamped).toContain('style="--season-hue:#D3A9DE">Libra</strong> Season');
  });

  it('re-renders the Cup for the release and refuses a shell without it', async () => {
    const shell = await readFile(new URL('../public/astrofolio/index.html', import.meta.url), 'utf8');
    const stamped = stampAstrofolioSeason(shell, 'pisces', { registry });
    expect(stamped.match(/cup-static__row is-season/gu)).toHaveLength(1);
    expect(stamped).toContain('<li class="cup-static__row is-season" data-static-sign="pisces"');
    expect(stampAstrofolioSeason(stamped, 'pisces', { registry })).toBe(stamped);

    // Without a newer record the page keeps its own; with one, both the table
    // and the record the script reads follow it.
    const carried = recordIn(shell);
    expect(recordIn(stamped)).toEqual(carried);
    const newer = { ...carried, crowd: { ...carried.crowd, holders: carried.crowd.holders.map(() => 1000) } };
    const updated = stampAstrofolioSeason(shell, 'pisces', { registry, cup: newer });
    expect(recordIn(updated)).toEqual(newer);
    expect(regionOf(updated, 'zodiac-cup')).toContain('12,000 wallets fill the stands.');

    const withoutCup = shell.replace('<!-- zodiac-cup:start -->', '');
    expect(() => stampAstrofolioSeason(withoutCup, 'pisces', { registry })).toThrow('no zodiac-cup region');
  });

  it('refuses an unrelated page rather than claiming a successful stamp', () => {
    expect(() => stampAstrofolioSeason('<h1>Terminal</h1>', 'leo')).toThrow('could not find');
  });
});
